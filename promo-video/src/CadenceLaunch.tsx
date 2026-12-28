import React from "react";
import { Audio } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Scene01Hook } from "./scenes/Scene01Hook";
import { Scene02Reveal } from "./scenes/Scene02Reveal";
import { Scene03Calendar } from "./scenes/Scene03Calendar";
import { Scene04Showcase } from "./scenes/Scene04Showcase";
import { Scene05Insights } from "./scenes/Scene05Insights";
import { Scene06Alerts } from "./scenes/Scene06Alerts";
import { Scene07Cta } from "./scenes/Scene07Cta";
import { COLORS, TRANSITION_FRAMES } from "./theme";
import voiceoverTiming from "./voiceover-timing.json";

export type CadenceLaunchProps = {
  readonly brandName: string;
  readonly websiteUrl: string;
  readonly brewCommand: string;
};

const MusicBed: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Gentle ambient swell at opening, duck cleanly under voiceover, fade out cleanly
  const vol = interpolate(
    frame,
    [0, 1.5 * fps, durationInFrames - 5.5 * fps, durationInFrames - 2.2 * fps, durationInFrames],
    [0, 0.13, 0.13, 0.17, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return <Audio src={staticFile("music.mp3")} volume={vol} />;
};

export const CadenceLaunch: React.FC<CadenceLaunchProps> = ({
  brandName,
  websiteUrl,
  brewCommand,
}) => {
  const [s1, s2, s3, s4, s5, s6, s7] = voiceoverTiming.scenes;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.darkBg }}>
      {/* Unified frame-accurate Mistral Voxtral narration track */}
      <Audio src={staticFile(voiceoverTiming.combinedFile)} volume={1} />

      {/* Warm Apple-keynote ambient music bed */}
      <MusicBed />

      {/* Subtle transition whooshes synced to scene boundaries */}
      {voiceoverTiming.scenes.slice(1).map((scene) => (
        <Audio
          key={`whoosh-${scene.id}`}
          from={Math.max(0, scene.startFrame - 4)}
          src={staticFile("sfx/whoosh.mp3")}
          volume={0.2}
        />
      ))}

      <TransitionSeries>
        <TransitionSeries.Sequence name="Hook" durationInFrames={s1.durationInFrames}>
          <Scene01Hook caption={s1.text} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="Product Reveal" durationInFrames={s2.durationInFrames}>
          <Scene02Reveal caption={s2.text} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
          motionBlur={{ shutterAngle: 180, samples: 12 }}
        />

        <TransitionSeries.Sequence name="Flipbook Calendar" durationInFrames={s3.durationInFrames}>
          <Scene03Calendar caption={s3.text} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="Workspace & Logos" durationInFrames={s4.durationInFrames}>
          <Scene04Showcase caption={s4.text} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-bottom" })}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
          motionBlur={{ shutterAngle: 180, samples: 12 }}
        />

        <TransitionSeries.Sequence name="Cashflow Insights" durationInFrames={s5.durationInFrames}>
          <Scene05Insights caption={s5.text} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="Alerts & Free Tier" durationInFrames={s6.durationInFrames}>
          <Scene06Alerts caption={s6.text} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="Cross-Platform CTA" durationInFrames={s7.durationInFrames}>
          <Scene07Cta
            brandName={brandName}
            websiteUrl={websiteUrl}
            brewCommand={brewCommand}
            caption={s7.text}
          />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
