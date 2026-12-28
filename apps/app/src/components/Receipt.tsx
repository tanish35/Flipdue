import React, { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "../lib/themeContext";

const TOOTH = 9;
const DEPTH = 5;

export const RECEIPT_FONT = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace',
});

function tornPath(width: number, height: number): string {
  const teeth = Math.max(1, Math.round(width / TOOTH));
  const step = width / teeth;
  const zig = (from: number, direction: 1 | -1, base: number, tip: number) =>
    Array.from(
      { length: teeth },
      (_, i) =>
        `L${(from + direction * (i + 0.5) * step).toFixed(2)} ${tip}L${(from + direction * (i + 1) * step).toFixed(2)} ${base}`,
    ).join("");
  return `M0 ${DEPTH}${zig(0, 1, DEPTH, 0)}L${width} ${height - DEPTH}${zig(width, -1, height - DEPTH, height)}Z`;
}

/** A strip of till paper, torn at both ends. */
export function Receipt({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <View
      style={styles.paper}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      {size.width > 0 ? (
        <View style={[StyleSheet.absoluteFill, styles.shadow]} pointerEvents="none">
          <Svg width={size.width} height={size.height}>
            <Path d={tornPath(size.width, size.height)} fill={colors.surface} stroke={isDark ? colors.border : "none"} strokeWidth={isDark ? 1 : 0} />
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { paddingHorizontal: 22, paddingVertical: 30 },
  shadow: Platform.select({
    web: {
      filter: "drop-shadow(0 0 0.6px rgba(0,0,0,0.28)) drop-shadow(0 10px 18px rgba(0,0,0,0.07))",
    } as any,
    default: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 10,
    },
  }),
});
