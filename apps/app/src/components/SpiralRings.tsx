import React from "react";
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

const RING_COUNT = 12;
const EDGE = 35.7;
const HEIGHT = 24;

/** How far the wire rises above the top edge of the card. */
export const RING_RISE = 8;

/** The twelve metal binding wires threaded through the top of the calendar. */
export function SpiralRings({ width }: { width: number }) {
  const step = (width - EDGE * 2) / (RING_COUNT - 1);
  return (
    <Svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`}>
      <Defs>
        <LinearGradient id="ringWire" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#8C8C8C" />
          <Stop offset="0.25" stopColor="#D4D4D4" />
          <Stop offset="0.48" stopColor="#FAFAFA" />
          <Stop offset="0.72" stopColor="#ABABAB" />
          <Stop offset="1" stopColor="#6E6E6E" />
        </LinearGradient>
        <LinearGradient id="ringShade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4A4A4A" stopOpacity="0.25" />
          <Stop offset="0.3" stopColor="#4A4A4A" stopOpacity="0" />
          <Stop offset="0.6" stopColor="#4A4A4A" stopOpacity="0" />
          <Stop offset="1" stopColor="#3A3A3A" stopOpacity="0.6" />
        </LinearGradient>
        <LinearGradient id="ringHole" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#9A9A9A" stopOpacity="0" />
          <Stop offset="0.45" stopColor="#8A8A8A" />
          <Stop offset="1" stopColor="#5E5E5E" />
        </LinearGradient>
      </Defs>
      {Array.from({ length: RING_COUNT }, (_, i) => (
        <G key={i} transform={`translate(${EDGE + i * step} 0)`}>
          <Path d="M-3.2 9C-3.2 12-4.7 13.6-4.7 16.6A4.7 4.7 0 0 0 4.7 16.6C4.7 13.6 3.2 12 3.2 9Z" fill="url(#ringHole)" />
          <Rect x={-3.2} y={0.5} width={6.4} height={18.6} rx={3.2} fill="url(#ringWire)" />
          <Rect x={-3.2} y={0.5} width={6.4} height={18.6} rx={3.2} fill="url(#ringShade)" />
        </G>
      ))}
    </Svg>
  );
}
