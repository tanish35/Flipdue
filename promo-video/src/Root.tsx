import React from "react";
import { Composition } from "remotion";
import { CadenceLaunch } from "./CadenceLaunch";
import voiceoverTiming from "./voiceover-timing.json";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="CadenceLaunch"
        component={CadenceLaunch}
        durationInFrames={voiceoverTiming.totalFrames}
        fps={voiceoverTiming.fps}
        width={1920}
        height={1080}
        defaultProps={{
          brandName: "Flipdue",
          websiteUrl: "flipdue.site",
          brewCommand: "brew install --cask tanish35/tap/flipdue",
        }}
      />
    </>
  );
};
