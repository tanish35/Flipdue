"""Generate tasteful, royalty-free Apple-style ambient background music and crisp UI SFX."""
import math
import os
import random
import struct
import subprocess
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
SFX = PUB / "sfx"
SFX.mkdir(parents=True, exist_ok=True)

SR = 44100


def write_wav_to_mp3(samples_lr, mp3_path, bitrate="160k"):
    wav_path = mp3_path.with_suffix(".tmp.wav")
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        buf = bytearray()
        for l, r in samples_lr:
            li = max(-32767, min(32767, int(l * 32767)))
            ri = max(-32767, min(32767, int(r * 32767)))
            buf.extend(struct.pack("<hh", li, ri))
        wf.writeframes(buf)
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(wav_path), "-codec:a", "libmp3lame", "-b:a", bitrate, str(mp3_path)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    wav_path.unlink(missing_ok=True)
    print(f"✓ Generated {mp3_path.relative_to(ROOT)} ({os.path.getsize(mp3_path)//1024} KB)")


def generate_music(duration_sec=65.0):
    """Warm, minimal Apple-keynote ambient pad progression (Cmaj9 -> Am9 -> Fmaj9 -> G6add9) with gentle felt pulse."""
    n = int(duration_sec * SR)
    chords = [
        [130.81, 196.00, 246.94, 293.66, 329.63],  # Cmaj9
        [110.00, 164.81, 196.00, 246.94, 261.63],  # Am9
        [87.31, 130.81, 174.61, 220.00, 246.94],   # Fmaj9
        [98.00, 146.83, 196.00, 220.00, 293.66],   # G6add9
    ]
    chord_len = 8.0
    samples = []
    # Smooth 2-pole low-pass state for warmth
    lp_l = lp_r = 0.0
    alpha = 0.085

    for i in range(n):
        t = i / SR
        c_idx = int(t // chord_len) % len(chords)
        next_idx = (c_idx + 1) % len(chords)
        local = (t % chord_len) / chord_len
        # Crossfade smoothly between chords at the end of each 8s bar
        xfade = max(0.0, (local - 0.80) / 0.20)
        xfade = xfade * xfade * (3 - 2 * xfade)

        cur_chord = chords[c_idx]
        nxt_chord = chords[next_idx]

        # Subtle breathing LFO + delicate 120bpm-ish eighth-note shimmer arpeggio
        breath = 0.72 + 0.28 * math.sin(2 * math.pi * 0.125 * t)
        val_l = 0.0
        val_r = 0.0

        for k in range(len(cur_chord)):
            f1 = cur_chord[k]
            f2 = nxt_chord[k]
            det = (k - 2) * 0.35
            amp = 0.068 if k == 0 else (0.042 if k == 1 else 0.024)
            s1 = math.sin(2 * math.pi * (f1 + det) * t) + 0.22 * math.sin(2 * math.pi * 2 * (f1 + det) * t)
            s2 = math.sin(2 * math.pi * (f2 + det) * t) + 0.22 * math.sin(2 * math.pi * 2 * (f2 + det) * t)
            s = s1 * (1 - xfade) + s2 * xfade
            pan = 0.3 + 0.4 * (k / (len(cur_chord) - 1))
            val_l += s * amp * (1 - pan) * breath
            val_r += s * amp * pan * breath

        # Soft high marimba/felt-piano arpeggio note every 0.5s
        step_dur = 0.5
        step_idx = int(t // step_dur)
        step_t = t % step_dur
        arp_freq = cur_chord[(step_idx % 4) + 1] * 2.0
        env = math.exp(-step_t * 6.5) * min(1.0, step_t / 0.012)
        arp = math.sin(2 * math.pi * arp_freq * t) * 0.040 * env
        # Alternate stereo softly
        if step_idx % 2 == 0:
            val_l += arp * 0.75
            val_r += arp * 0.40
        else:
            val_l += arp * 0.40
            val_r += arp * 0.75

        # Subtle warm bass sub-pulse every 2s
        sub_t = t % 2.0
        sub_env = math.exp(-sub_t * 2.1) * min(1.0, sub_t / 0.04)
        sub_freq = cur_chord[0] * 0.5
        sub = math.sin(2 * math.pi * sub_freq * t) * 0.095 * sub_env
        val_l += sub
        val_r += sub

        lp_l += alpha * (val_l - lp_l)
        lp_r += alpha * (val_r - lp_r)

        # Gentle fade in/out
        master = 1.0
        if t < 1.8:
            master = t / 1.8
        elif t > duration_sec - 2.5:
            master = max(0.0, (duration_sec - t) / 2.5)

        samples.append((lp_l * master * 1.45, lp_r * master * 1.45))

    write_wav_to_mp3(samples, PUB / "music.mp3", bitrate="192k")


def generate_whoosh():
    """Silky soft transition whoosh (0.55s)."""
    dur = 0.55
    n = int(dur * SR)
    rng = random.Random(42)
    lp = 0.0
    prev = 0.0
    samples = []
    for i in range(n):
        t = i / SR
        p = t / dur
        env = math.sin(math.pi * p) ** 2.2
        white = rng.uniform(-1, 1)
        # Sweep cutoff upward then downward smoothly
        cutoff = 0.02 + 0.14 * math.sin(math.pi * p) ** 1.4
        lp += cutoff * (white - lp)
        hp = lp - prev * 0.90
        prev = lp
        s = hp * env * 0.48
        pan = 0.35 + 0.30 * p
        samples.append((s * (1 - pan) * 1.6, s * pan * 1.6))
    write_wav_to_mp3(samples, SFX / "whoosh.mp3")


def generate_paper_flip():
    """Crisp tactile desk-calendar page flip sound (0.42s)."""
    dur = 0.42
    n = int(dur * SR)
    rng = random.Random(7)
    lp1 = lp2 = 0.0
    samples = []
    for i in range(n):
        t = i / SR
        p = t / dur
        # Crisp double-textured paper rustle + soft thump as page settles
        env = math.sin(math.pi * p) ** 1.2 * (0.45 + 0.55 * math.exp(-((p - 0.55) / 0.18) ** 2))
        white = rng.uniform(-1, 1)
        lp1 += 0.24 * (white - lp1)
        lp2 += 0.06 * (lp1 - lp2)
        rustle = (lp1 - lp2) * env * 0.62
        # Soft settle tap near 0.30s
        tap_t = t - 0.29
        tap = math.sin(2 * math.pi * 165 * tap_t) * math.exp(-tap_t * 42) * 0.25 if tap_t >= 0 else 0.0
        s = rustle + tap
        samples.append((s * 0.9, s * 1.0))
    write_wav_to_mp3(samples, SFX / "paper-flip.mp3")


def generate_pop():
    """Delicate Apple-like glassy UI pop (0.16s)."""
    dur = 0.16
    n = int(dur * SR)
    samples = []
    for i in range(n):
        t = i / SR
        env = math.exp(-t * 36.0) * min(1.0, t / 0.004)
        freq = 540 + 480 * math.exp(-t * 45.0)
        s = (math.sin(2 * math.pi * freq * t) + 0.25 * math.sin(2 * math.pi * freq * 2 * t)) * env * 0.42
        samples.append((s, s))
    write_wav_to_mp3(samples, SFX / "pop.mp3")


def generate_chime():
    """Warm crystalline reveal/CTA chime (1.6s, Cmaj9 sparkle)."""
    dur = 1.6
    n = int(dur * SR)
    notes = [(523.25, 0.0, 0.26), (659.25, 0.055, 0.22), (783.99, 0.11, 0.18), (987.77, 0.17, 0.14), (1174.66, 0.23, 0.12)]
    samples = []
    for i in range(n):
        t = i / SR
        val_l = val_r = 0.0
        for idx, (freq, delay, amp) in enumerate(notes):
            nt = t - delay
            if nt < 0:
                continue
            env = math.exp(-nt * 2.8) * min(1.0, nt / 0.008)
            s = (math.sin(2 * math.pi * freq * nt) + 0.18 * math.sin(2 * math.pi * freq * 2 * nt)) * env * amp
            pan = 0.25 + 0.5 * (idx / (len(notes) - 1))
            val_l += s * (1 - pan) * 1.4
            val_r += s * pan * 1.4
        samples.append((val_l, val_r))
    write_wav_to_mp3(samples, SFX / "chime.mp3")


if __name__ == "__main__":
    generate_music(65.0)
    generate_whoosh()
    generate_paper_flip()
    generate_pop()
    generate_chime()
