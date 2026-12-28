import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useVideoConfig } from "remotion";
import { Backdrop, CaptionBar } from "../components/SceneChrome";
import { SpiralCalendarDemo } from "../components/SpiralCalendarDemo";
import { SANS } from "../theme";

export const Scene03Calendar: React.FC<{ readonly caption: string }> = ({ caption }) => {
  const { fps } = useVideoConfig();

  // Matches internal SpiralCalendarDemo cue timings:
  // Popover opens at ~1.2s, flips page Dec->Jan at ~4.0s
  return (
    <AbsoluteFill style={{ fontFamily: SANS }}>
      <Backdrop mode="warm" accent="green" />
      <Audio from={Math.round(1.25 * fps)} src={staticFile("sfx/pop.mp3")} volume={0.22} />
      <Audio from={Math.round(4.05 * fps)} src={staticFile("sfx/paper-flip.mp3")} volume={0.34} />

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", zIndex: 1 }}>
        <SpiralCalendarDemo />
      </AbsoluteFill>

      <CaptionBar text={caption} />
    </AbsoluteFill>
  );
};
