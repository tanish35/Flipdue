import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import type { Subscription } from "@cadence/shared";
import { BrandIcon } from "./BrandIcon";

const ICON = 28;
const OUTLINE = 1.3;

// Front to back, relative to the day centre.
const FAN = [
  { x: -7.2, y: -1.5, rotate: -8, size: ICON },
  { x: 1, y: -2, rotate: 5, size: ICON },
  { x: 9.5, y: -1, rotate: 11, size: 24 },
];

interface DayIconsProps {
  subscriptions: Subscription[];
  /** Alternates the resting tilt between days. */
  tiltRight: boolean;
  /** Gathers the fan together while the day is pressed or open. */
  gathered: boolean;
}

/** Tilted app icon, or a fanned stack of up to three, shown in place of a day number. */
export function DayIcons({ subscriptions, tiltRight, gathered }: DayIconsProps) {
  const spread = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(spread, {
      toValue: gathered ? 0.55 : 1,
      stiffness: 420,
      damping: gathered ? 30 : 16,
      mass: 0.9,
      useNativeDriver: false,
    }).start();
  }, [gathered, spread]);

  const stacked = subscriptions.length > 1;
  const layers = stacked ? FAN : [{ x: -1.5, y: -1.5, rotate: tiltRight ? 6 : -6, size: ICON }];

  return (
    <View style={styles.wrap} pointerEvents="none">
      {subscriptions
        .slice(0, layers.length)
        .map((sub, index) => {
          const layer = layers[index]!;
          const scaled = (value: number) => spread.interpolate({ inputRange: [0, 1], outputRange: [0, value] });
          const rotate = spread.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${layer.rotate}deg`] });
          return (
            <Animated.View
              key={sub.id}
              style={[
                styles.layer,
                { transform: [{ translateX: scaled(layer.x) }, { translateY: scaled(layer.y) }, { rotate }] },
              ]}
            >
              <BrandIcon
                iconKey={sub.iconKey}
                name={sub.name}
                bg={sub.iconBg}
                iconUrl={sub.iconUrl}
                size={stacked ? layer.size + OUTLINE * 2 : layer.size}
                withShadow
                borderWidth={stacked ? OUTLINE : 0}
              />
            </Animated.View>
          );
        })
        .reverse()}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFillObject,
  },
  layer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
});
