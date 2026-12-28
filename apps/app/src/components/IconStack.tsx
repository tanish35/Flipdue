import React from "react";
import { StyleSheet, View } from "react-native";
import type { Subscription } from "@cadence/shared";
import { BrandIcon } from "./BrandIcon";

const OUTLINE = 1.3;

interface IconStackProps {
  subscriptions: Subscription[];
  /** Footprint of the whole stack. */
  size?: number;
}

/** Cascade of up to three app icons, front one at the bottom left. */
export function IconStack({ subscriptions, size = 38 }: IconStackProps) {
  const visible = subscriptions.slice(0, 3);
  const icon = size * 0.71;
  const step = (size - icon) / Math.max(1, visible.length - 1);

  return (
    <View style={{ width: size, height: size }}>
      {visible
        .map((sub, index) => (
          <View
            key={sub.id}
            style={[styles.layer, { left: index * step - OUTLINE, bottom: index * step - OUTLINE }]}
          >
            <BrandIcon
              iconKey={sub.iconKey}
              name={sub.name}
              bg={sub.iconBg}
              iconUrl={sub.iconUrl}
              size={icon + OUTLINE * 2}
              borderWidth={OUTLINE}
            />
          </View>
        ))
        .reverse()}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: "absolute",
  },
});
