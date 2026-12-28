import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

const isNativeMobile = Platform.OS === "ios" || Platform.OS === "android";

export function hapticSelection() {
  if (!isNativeMobile) return;
  Haptics.selectionAsync().catch(() => undefined);
}

export function hapticLight() {
  if (!isNativeMobile) return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

export function hapticSuccess() {
  if (!isNativeMobile) return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
