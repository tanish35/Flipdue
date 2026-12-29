import { buildPushPayload } from "@block65/webcrypto-web-push";
import type { Env } from "./types.ts";

export class PushExpiredError extends Error {}

export const pushConfigured = (env: Env) => Boolean(env.VAPID_PUBLIC_KEY?.trim() && env.VAPID_PRIVATE_KEY?.trim());

/** Sends one notification to a browser, which shows it even with Flipdue closed. */
export async function sendWebPush(
  env: Env,
  secrets: Record<string, string>,
  title: string,
  body: string,
): Promise<void> {
  if (!pushConfigured(env)) throw new Error("Browser notifications are not set up on the server");
  const { endpoint, p256dh, auth } = secrets;
  if (!endpoint || !p256dh || !auth) throw new Error("This browser needs to be turned on again");
  const request = await buildPushPayload(
    { data: JSON.stringify({ title, body }), options: { ttl: 24 * 60 * 60 } },
    { endpoint, expirationTime: null, keys: { p256dh, auth } },
    { subject: env.APP_ORIGIN, publicKey: env.VAPID_PUBLIC_KEY!.trim(), privateKey: env.VAPID_PRIVATE_KEY!.trim() },
  );
  const res = await fetch(endpoint, request);
  // The push service forgets a browser that unsubscribed or cleared its data.
  if (res.status === 404 || res.status === 410) throw new PushExpiredError("This browser is no longer subscribed");
  if (!res.ok) throw new Error(`Push service returned ${res.status}`);
}
