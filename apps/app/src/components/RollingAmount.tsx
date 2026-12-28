import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Text, type StyleProp, type TextStyle } from "react-native";
import { formatMoney } from "@cadence/shared";

interface RollingAmountProps {
  value: number;
  currency: string;
  style?: StyleProp<TextStyle>;
}

/** A money figure that counts from its old value to its new one instead of jumping. */
export function RollingAmount({ value, currency, style }: RollingAmountProps) {
  const [display, setDisplay] = useState(value);
  const animated = useRef(new Animated.Value(value)).current;
  const reduceMotion = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        reduceMotion.current = enabled;
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const id = animated.addListener(({ value: v }) => setDisplay(v));
    const animation = Animated.timing(animated, {
      toValue: value,
      duration: reduceMotion.current ? 0 : 700,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished) setDisplay(value);
    });
    return () => {
      animation.stop();
      animated.removeListener(id);
    };
  }, [value, animated]);

  return <Text style={style}>{formatMoney(display, currency)}</Text>;
}
