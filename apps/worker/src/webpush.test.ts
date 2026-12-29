import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { describe, it } from "node:test";
import { handleCreateChannel, handleTestChannel } from "./settings.ts";
import { req, setup as baseSetup } from "./testSupport.ts";

const b64 = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(bytes as ArrayBuffer).toString("base64url");

async function keyPair() {
  const pair = await webcrypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const publicKey = b64(await webcrypto.subtle.exportKey("raw", pair.publicKey));
  const { d } = await webcrypto.subtle.exportKey("jwk", pair.privateKey);
  return { publicKey, privateKey: d! };
}

async function setup() {
  const test = await baseSetup();
  test.env.ENCRYPTION_KEY = "test-encryption-key-0123456789abcdef";
  const server = await keyPair();
  test.env.VAPID_PUBLIC_KEY = server.publicKey;
  test.env.VAPID_PRIVATE_KEY = server.privateKey;
  test.env.APP_ORIGIN = "https://flipdue.xyz";
  const browser = await keyPair();
  const subscribe = (endpoint: string) =>
    handleCreateChannel(
      req({
        type: "push",
        label: "Chrome on Mac",
        secrets: { endpoint, p256dh: browser.publicKey, auth: b64(webcrypto.getRandomValues(new Uint8Array(16))) },
      }),
      test.env,
      test.user,
    );
  return { ...test, subscribe };
}

const channels = async (env: Awaited<ReturnType<typeof setup>>["env"]) =>
  (await env.DB.prepare(`SELECT * FROM notification_channels WHERE type = 'push'`).bind().all()).results as Array<{
    id: string;
    enabled: number;
  }>;

/** Runs `work` with the push service answering `status`. */
async function withPushService(status: number, work: (calls: Request[]) => Promise<void>) {
  const realFetch = globalThis.fetch;
  const calls: Request[] = [];
  globalThis.fetch = (async (input: string, init: RequestInit) => {
    calls.push(new Request(input, init));
    return new Response(null, { status });
  }) as typeof fetch;
  try {
    await work(calls);
  } finally {
    globalThis.fetch = realFetch;
  }
}

describe("web push", () => {
  it("keeps one channel per browser and rejects a subscription that is not https", async () => {
    const { env, subscribe } = await setup();
    assert.equal((await subscribe("https://push.example/a")).status, 201);
    assert.equal((await subscribe("https://push.example/a")).status, 201);
    assert.equal((await channels(env)).length, 1);
    assert.equal((await subscribe("http://push.example/b")).status, 400);
  });

  it("sends an encrypted, signed message to the browser", async () => {
    const { env, user, subscribe } = await setup();
    await subscribe("https://push.example/a");
    const [channel] = await channels(env);
    await withPushService(201, async (calls) => {
      const res = await handleTestChannel(req(undefined), env, user, channel!.id);
      assert.equal(res.status, 200);
      assert.equal(calls[0]!.url, "https://push.example/a");
      assert.equal(calls[0]!.headers.get("content-encoding"), "aes128gcm");
      assert.match(calls[0]!.headers.get("authorization") ?? "", /^vapid /i);
    });
  });

  it("turns a channel off once the browser has unsubscribed", async () => {
    const { env, user, subscribe } = await setup();
    await subscribe("https://push.example/a");
    const [channel] = await channels(env);
    await withPushService(410, async () => {
      const res = await handleTestChannel(req(undefined), env, user, channel!.id);
      assert.equal(res.status, 502);
    });
    assert.equal((await channels(env))[0]!.enabled, 0);
  });
});
