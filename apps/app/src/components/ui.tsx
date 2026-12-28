import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { ChevronDown, Minus, Plus } from "lucide-react-native";
import { formatMoney } from "@cadence/shared";
import { COLORS, TABULAR_NUMS } from "../theme";

/** An amount with the cents set quieter than the whole part. */
export function Money({
  amount,
  currency,
  style,
  centsColor = "#A6A6A9",
}: {
  amount: number;
  currency: string;
  style?: StyleProp<TextStyle>;
  centsColor?: string;
}) {
  const text = formatMoney(amount, currency);
  const cut = text.search(/\.\d{2}$/);
  return (
    <Text style={[styles.money, TABULAR_NUMS, style]}>
      {cut < 0 ? text : text.slice(0, cut)}
      {cut < 0 ? null : <Text style={{ color: centsColor }}>{text.slice(cut)}</Text>}
    </Text>
  );
}

export function SectionTitle({ children, note, action }: { children: string; note?: string; action?: React.ReactNode }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {children}
        {note ? <Text style={styles.sectionNote}> {note}</Text> : null}
      </Text>
      {action}
    </View>
  );
}

/** Small grey pill, the same one that sorts Upcoming. */
export function PillButton({
  label,
  onPress,
  chevron,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  chevron?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [styles.pill, chevron && { paddingRight: 9 }, pressed && styles.dim]}
    >
      <Text style={styles.pillText}>{label}</Text>
      {chevron ? <ChevronDown size={15} color="#5C5C5E" strokeWidth={2} /> : null}
    </Pressable>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.primary, style, (pressed || disabled) && styles.dim]}
    >
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

export function Toggle({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  const position = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(position, {
      toValue: value ? 1 : 0,
      duration: 200,
      easing: Easing.bezier(0.3, 0.2, 0.2, 1),
      useNativeDriver: false,
    }).start();
  }, [value, position]);

  return (
    <Pressable
      onPress={() => onChange(!value)}
      hitSlop={8}
      role="switch"
      aria-checked={value}
      accessibilityLabel={label}
    >
      <Animated.View
        style={[
          styles.track,
          { backgroundColor: position.interpolate({ inputRange: [0, 1], outputRange: ["#E3E3E6", COLORS.todayBg] }) },
        ]}
      >
        <Animated.View
          style={[
            styles.thumb,
            { transform: [{ translateX: position.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }) }] },
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}

export function Stepper({ label, onStep }: { label: string; onStep: (direction: 1 | -1) => void }) {
  return (
    <View style={styles.stepper}>
      <Pressable
        onPress={() => onStep(-1)}
        accessibilityRole="button"
        accessibilityLabel={`${label}, earlier or fewer`}
        style={({ pressed }) => [styles.step, pressed && styles.stepPressed]}
      >
        <Minus size={15} color={COLORS.text} strokeWidth={2} />
      </Pressable>
      <View style={styles.stepRule} />
      <Pressable
        onPress={() => onStep(1)}
        accessibilityRole="button"
        accessibilityLabel={`${label}, later or more`}
        style={({ pressed }) => [styles.step, pressed && styles.stepPressed]}
      >
        <Plus size={15} color={COLORS.text} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

/** A setting or form line: label left, value or control right, optional content opening in place. */
export function Row({
  label,
  detail,
  value,
  right,
  onPress,
  open,
  children,
  last,
  tone,
}: {
  label: string;
  detail?: string;
  value?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  /** Leave undefined for rows that do not open. */
  open?: boolean;
  children?: React.ReactNode;
  last?: boolean;
  tone?: "danger";
}) {
  const body = (
    <>
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, tone === "danger" && { color: COLORS.dangerRed }]}>{label}</Text>
        {detail ? (
          <Text style={styles.rowDetail} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text style={[styles.rowValue, open && { color: COLORS.text }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {right}
      {open !== undefined ? (
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <ChevronDown size={18} color="#B4B4B7" strokeWidth={1.8} />
        </View>
      ) : null}
    </>
  );

  return (
    <View style={[styles.rowWrap, last && { borderBottomWidth: 0 }]}>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          aria-expanded={open}
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.55 }]}
        >
          {body}
        </Pressable>
      ) : (
        <View style={styles.row}>{body}</View>
      )}
      {open !== false && children ? <View style={styles.rowOpen}>{children}</View> : null}
    </View>
  );
}

export function Choices<T extends string>({
  options,
  value,
  onChange,
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.choices} role="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            role="radio"
            aria-checked={selected}
            style={({ pressed }) => [styles.choice, selected && styles.choiceOn, pressed && styles.dim]}
          >
            <Text style={[styles.choiceText, selected && styles.choiceTextOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({ style, onFocus, onBlur, ...props }: TextInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor="#ABABAE"
      {...props}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[styles.field, NO_OUTLINE, focused && styles.fieldFocused, style]}
    />
  );
}

/** Asks for a second tap before doing something that cannot be undone. */
export function ConfirmText({
  label,
  confirmLabel,
  onConfirm,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(id);
  }, [armed]);
  return (
    <Pressable
      hitSlop={8}
      accessibilityRole="button"
      onPress={() => {
        if (armed) onConfirm();
        setArmed(!armed);
      }}
      style={({ pressed }) => pressed && styles.dim}
    >
      <Text style={[styles.textAction, { color: COLORS.dangerRed }]}>{armed ? confirmLabel : label}</Text>
    </Pressable>
  );
}

export function TextAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable hitSlop={8} accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && styles.dim}>
      <Text style={styles.textAction}>{label}</Text>
    </Pressable>
  );
}

export const NO_OUTLINE = Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null;

const styles = StyleSheet.create({
  dim: { opacity: 0.6 },
  money: { color: COLORS.text, letterSpacing: -0.3 },
  sectionHead: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  sectionTitle: { fontSize: 18.5, fontWeight: "600", letterSpacing: -0.3, color: COLORS.text },
  sectionNote: { fontWeight: "400", color: "#9A9A9C" },
  pill: {
    height: 28,
    paddingHorizontal: 11,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: COLORS.pillBg,
  },
  pillText: { fontSize: 13, fontWeight: "500", color: "#5C5C5E" },
  primary: {
    height: 48,
    paddingHorizontal: 22,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.todayBg,
  },
  primaryText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF", letterSpacing: -0.2 },
  track: { width: 46, height: 28, borderRadius: 14, padding: 2.5 },
  thumb: {
    width: 23,
    height: 23,
    borderRadius: 11.5,
    backgroundColor: "#FFFFFF",
    ...(Platform.OS === "web" ? ({ boxShadow: "0 1px 3px rgba(0,0,0,0.2)" } as any) : null),
  },
  stepper: { height: 32, borderRadius: 16, flexDirection: "row", alignItems: "center", backgroundColor: COLORS.pillBg },
  step: { width: 40, height: 32, alignItems: "center", justifyContent: "center", borderRadius: 16 },
  stepPressed: { backgroundColor: "#E4E4E6" },
  stepRule: { width: 1, height: 16, backgroundColor: "#DCDCDF" },
  rowWrap: { borderBottomWidth: 1, borderBottomColor: "#EFEFF0" },
  row: { minHeight: 54, paddingVertical: 11, flexDirection: "row", alignItems: "center", gap: 10 },
  rowText: { flex: 1, minWidth: 0 },
  rowLabel: { fontSize: 16, color: COLORS.text, letterSpacing: -0.2 },
  rowDetail: { marginTop: 2, fontSize: 13.5, lineHeight: 18, color: "#858587" },
  rowValue: { maxWidth: "55%", fontSize: 16, color: "#858587", letterSpacing: -0.2 },
  rowOpen: { paddingTop: 2, paddingBottom: 18, gap: 14 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  choice: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 17,
    justifyContent: "center",
    backgroundColor: COLORS.pillBg,
  },
  choiceOn: { backgroundColor: COLORS.todayBg },
  choiceText: { fontSize: 14, fontWeight: "500", color: "#4C4C4F" },
  choiceTextOn: { color: "#FFFFFF" },
  field: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: COLORS.pillBg,
    fontSize: 16,
    color: COLORS.text,
  },
  fieldFocused: { borderColor: "#111113", backgroundColor: "#FFFFFF" },
  textAction: { fontSize: 14.5, fontWeight: "500", color: COLORS.text },
});
