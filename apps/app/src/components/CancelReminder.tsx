import React, { useMemo, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { addDays, formatRelativeDay } from "@cadence/shared";
import { useTheme } from "../lib/themeContext";
import { type ThemeColors } from "../theme";
import { DatePicker } from "./DatePicker";
import { Choices } from "./ui";

/** Days between cancelling and being charged, for the one-tap choices. */
const BEFORE_RENEWAL = [
  { days: 1, label: "Day before" },
  { days: 3, label: "3 days before" },
  { days: 7, label: "1 week before" },
];
const EARLY_NOTICE = [0, 1, 3, 7];

const noticeLabel = (days: number) =>
  days === 0 ? "That day" : days === 7 ? "1 week earlier" : `${days} day${days === 1 ? "" : "s"} earlier`;

export function CancelReminder({
  date,
  daysBefore,
  renewalDate,
  today,
  trial,
  onChange,
}: {
  date: string | null;
  daysBefore: number;
  renewalDate: string;
  today: string;
  trial: boolean;
  onChange: (date: string | null, daysBefore: number) => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const presets = BEFORE_RENEWAL.map((p) => ({ ...p, date: addDays(renewalDate, -p.days) })).filter(
    (p) => p.date >= today,
  );
  const preset = presets.find((p) => p.date === date);
  const [picking, setPicking] = useState(date !== null && !preset);

  const selected = picking ? "pick" : date === null ? "off" : preset ? String(preset.days) : "pick";
  // A first reminder comes a day early, so there is still time to act on it.
  const notice = date === null ? 1 : daysBefore;

  const choose = (value: string) => {
    setPicking(value === "pick");
    if (value === "off") onChange(null, 0);
    else if (value !== "pick") onChange(addDays(renewalDate, -Number(value)), notice);
  };

  return (
    <>
      <Text style={styles.label}>{trial ? "Cancel before the trial ends" : "Cancel before it renews"}</Text>
      <Choices
        options={[
          { value: "off", label: "Off" },
          ...presets.map((p) => ({ value: String(p.days), label: p.label })),
          { value: "pick", label: "Pick a date" },
        ]}
        value={selected}
        onChange={choose}
      />
      {selected === "pick" ? (
        <DatePicker
          value={date ?? (presets[0]?.date || today)}
          today={today}
          onChange={(next) => onChange(next, notice)}
        />
      ) : null}
      {date ? (
        <>
          <Text style={styles.label}>Remind me</Text>
          <Choices
            options={(EARLY_NOTICE.includes(daysBefore) ? EARLY_NOTICE : [...EARLY_NOTICE, daysBefore]).map((d) => ({
              value: String(d),
              label: noticeLabel(d),
            }))}
            value={String(daysBefore)}
            onChange={(value) => onChange(date, Number(value))}
          />
          <Text style={[styles.hint, (date < today || date >= renewalDate) && { color: colors.dangerRed }]}>
            {date < today
              ? "This date has passed, so no reminder will be sent."
              : date >= renewalDate
                ? "This is not before the renewal, so you would be charged first."
                : `Cancel by ${formatRelativeDay(date, today)}. Reminders go wherever you turned them on in Settings.`}
          </Text>
        </>
      ) : null}
    </>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    label: { fontSize: 13.5, color: COLORS.textSecondary, marginBottom: -6 },
    hint: { fontSize: 13, lineHeight: 18, color: COLORS.textSecondary },
  });
