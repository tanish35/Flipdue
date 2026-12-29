import React from "react";
import { Composition } from "remotion";
import { CadenceLaunch } from "./CadenceLaunch";
import voiceoverTiming from "./voiceover-timing.json";
import { FPS, Promo, TOTAL } from "./v2/Promo";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="Flipdue2" component={Promo} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
      <Composition
        id="CadenceLaunch"
        component={CadenceLaunch}
        durationInFrames={voiceoverTiming.totalFrames}
        fps={voiceoverTiming.fps}
        width={1920}
        height={1080}
        defaultProps={{
          brandName: "Flipdue",
          websiteUrl: "flipdue.xyz",
          brewCommand: "brew install --cask tanish35/tap/flipdue",
        }}
      />
    </>
  );
};
