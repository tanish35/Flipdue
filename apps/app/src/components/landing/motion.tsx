import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, View, type StyleProp, type ViewStyle } from "react-native";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Tracks whether a view is on screen, so demos only play while someone can see them. */
export function useInView(threshold = 0.3) {
  const ref = useRef<View>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = ref.current as unknown as Element | null;
    if (!node || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setInView(!!entry?.isIntersecting), { threshold });
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

/** Loops 0..holds.length-1, staying on each step for its own time. Rewinds when out of view. */
export function useSteps(holds: number[], active: boolean) {
  const [step, setStep] = useState(0);
  const still = prefersReducedMotion();
  useEffect(() => {
    if (still) return;
    if (!active) {
      setStep(0);
      return;
    }
    const timer = setTimeout(() => setStep((s) => (s + 1) % holds.length), holds[step]);
    return () => clearTimeout(timer);
  }, [step, active, still, holds]);
  return still ? holds.length - 1 : step;
}

/** Fades and slides its children in while `show` is true. */
export function Appear({
  show,
  delay = 0,
  x = 0,
  y = 14,
  style,
  children,
}: {
  show: boolean;
  delay?: number;
  x?: number;
  y?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  const value = useRef(new Animated.Value(show ? 1 : 0)).current;
  useEffect(() => {
    const animation = Animated.timing(value, {
      toValue: show ? 1 : 0,
      duration: prefersReducedMotion() ? 0 : show ? 420 : 220,
      delay: show ? delay : 0,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [show, delay, value]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: value,
          transform: [
            { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [x, 0] }) },
            { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** A section that rises into place the first time it is scrolled to. */
export function Reveal({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const [ref, inView] = useInView(0.08);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (inView) setSeen(true);
  }, [inView]);
  return (
    <View ref={ref} style={style}>
      <Appear show={seen} y={28}>
        {children}
      </Appear>
    </View>
  );
}
