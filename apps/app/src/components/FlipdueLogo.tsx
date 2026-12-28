import React from "react";
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

/** Flipdue brand mark — obsidian desk calendar with peeled emerald corner. */
export function FlipdueLogo({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" fill="none">
      <Defs>
        <LinearGradient id="fdBg" x1="160" y1="0" x2="864" y2="1024" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#22222A" />
          <Stop offset="48%" stopColor="#111115" />
          <Stop offset="100%" stopColor="#070709" />
        </LinearGradient>
        <RadialGradient id="fdGlow" cx="50%" cy="16%" r="58%">
          <Stop offset="0%" stopColor="#34D399" stopOpacity="0.28" />
          <Stop offset="55%" stopColor="#10B981" stopOpacity="0.06" />
          <Stop offset="100%" stopColor="#09090B" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="fdSheet" x1="200" y1="220" x2="824" y2="820" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFFFFF" />
          <Stop offset="100%" stopColor="#DFDFE6" />
        </LinearGradient>
        <LinearGradient id="fdEmerald" x1="520" y1="540" x2="820" y2="830" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#34D399" />
          <Stop offset="100%" stopColor="#059669" />
        </LinearGradient>
        <LinearGradient id="fdCurl" x1="585" y1="585" x2="770" y2="770" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFFFFF" />
          <Stop offset="100%" stopColor="#B9B9C4" />
        </LinearGradient>
        <LinearGradient id="fdRing" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor="#52525B" />
          <Stop offset="50%" stopColor="#FFFFFF" />
          <Stop offset="100%" stopColor="#3F3F46" />
        </LinearGradient>
        <ClipPath id="fdBaseClip">
          <Rect x="214" y="240" width="596" height="570" rx="94" />
        </ClipPath>
      </Defs>
      <Rect x="0" y="0" width="1024" height="1024" rx="228" fill="url(#fdBg)" />
      <Rect x="0" y="0" width="1024" height="1024" rx="228" fill="url(#fdGlow)" />
      <Rect x="10" y="10" width="1004" height="1004" rx="218" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="8" />
      <G clipPath="url(#fdBaseClip)">
        <Rect x="214" y="240" width="596" height="570" rx="94" fill="url(#fdEmerald)" />
        <Path d="M684 718L710 744L762 688" stroke="#FFFFFF" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
      </G>
      <Path
        d="M214 334C214 282.085 256.085 240 308 240H716C767.915 240 810 282.085 810 334V570L570 810H308C256.085 810 214 767.915 214 716V334Z"
        fill="url(#fdSheet)"
      />
      <Rect x="330" y="388" width="320" height="72" rx="36" fill="#111115" />
      <Rect x="330" y="510" width="218" height="72" rx="36" fill="#111115" />
      <Rect x="330" y="388" width="76" height="306" rx="38" fill="#111115" />
      <Circle cx="484" cy="656" r="36" fill="url(#fdEmerald)" />
      <Path d="M570 810L570 644C570 603.131 603.131 570 644 570L810 570L570 810Z" fill="url(#fdCurl)" />
      <Circle cx="332" cy="296" r="22" fill="#18181D" />
      <Circle cx="452" cy="296" r="22" fill="#18181D" />
      <Circle cx="572" cy="296" r="22" fill="#18181D" />
      <Circle cx="692" cy="296" r="22" fill="#18181D" />
      <Rect x="312" y="156" width="40" height="152" rx="20" fill="url(#fdRing)" />
      <Rect x="432" y="156" width="40" height="152" rx="20" fill="url(#fdRing)" />
      <Rect x="552" y="156" width="40" height="152" rx="20" fill="url(#fdRing)" />
      <Rect x="672" y="156" width="40" height="152" rx="20" fill="url(#fdRing)" />
    </Svg>
  );
}
