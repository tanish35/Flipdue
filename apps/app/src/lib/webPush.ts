import type { NotificationChannel } from "@cadence/shared";
import { api } from "./api";

export function webPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

const toBase64Url = (bytes: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const fromBase64Url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** The reminder channel that belongs to this browser, if it has one. */
export async function thisBrowserChannel(): Promise<NotificationChannel | null> {
  const subscription = await currentSubscription();
  if (!subscription) return null;
  const hash = toBase64Url(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(subscription.endpoint)),
  );
  const { channels } = await api.listChannels();
  return channels.find((c) => c.type === "push" && c.config.endpointHash === hash) ?? null;
}

function browserName(): string {
  const agent = navigator.userAgent;
  const browser = /Edg\//.test(agent) ? "Edge" : /Firefox\//.test(agent) ? "Firefox" : /Chrome\//.test(agent) ? "Chrome" : "Safari";
  const system = /Android/.test(agent) ? "Android" : /iPhone|iPad/.test(agent) ? "iPhone" : /Mac/.test(agent) ? "Mac" : /Windows/.test(agent) ? "Windows" : "Linux";
  return `${browser} on ${system}`;
}

/** Call only after notification permission has been granted. */
export async function subscribeThisBrowser(): Promise<void> {
  const { vapidPublicKey } = await api.authStatus();
  if (!vapidPublicKey) throw new Error("Browser notifications aren't set up on the server yet.");
  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: fromBase64Url(vapidPublicKey),
    }));
  const { keys } = subscription.toJSON();
  await api.createChannel({
    type: "push",
    label: browserName(),
    config: {},
    secrets: { endpoint: subscription.endpoint, p256dh: keys!.p256dh!, auth: keys!.auth! },
  });
}

export async function unsubscribeThisBrowser(): Promise<void> {
  const channel = await thisBrowserChannel();
  if (channel) await api.deleteChannel(channel.id);
  await (await currentSubscription())?.unsubscribe();
}
