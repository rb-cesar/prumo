import { describe, expect, it, vi } from "vitest";
import { FcmPushSender } from "./fcm-push-sender.ts";

async function accountOf() {
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  const der = Buffer.from(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  return {
    project_id: "yuna",
    client_email: "push@yuna.iam.gserviceaccount.com",
    private_key: `-----BEGIN PRIVATE KEY-----\n${der.toString("base64")}\n-----END PRIVATE KEY-----\n`,
  };
}

const ALERT = { title: "Yuna", body: "Para hoje:\nLuz" };

function fetchAnswering(sendStatus: number) {
  return vi.fn(async (url: string, _init: RequestInit) =>
    url.includes("oauth2")
      ? Response.json({ access_token: "access", expires_in: 3600 })
      : new Response("{}", { status: sendStatus }),
  );
}

describe("FcmPushSender", () => {
  it("pede o acesso uma vez e manda o aviso a cada aparelho", async () => {
    const fetchFn = fetchAnswering(200);
    const sender = new FcmPushSender(await accountOf(), fetchFn);

    await expect(sender.send("a", ALERT)).resolves.toBe("sent");
    await expect(sender.send("b", ALERT)).resolves.toBe("sent");

    expect(fetchFn).toHaveBeenCalledTimes(3);
    const [url, init] = fetchFn.mock.calls[1] ?? [];
    expect(url).toBe("https://fcm.googleapis.com/v1/projects/yuna/messages:send");
    expect(JSON.parse(String(init?.body)).message).toMatchObject({
      token: "a",
      notification: ALERT,
    });
  });

  it("diz quando o aparelho não existe mais", async () => {
    const sender = new FcmPushSender(await accountOf(), fetchAnswering(404));

    await expect(sender.send("a", ALERT)).resolves.toBe("unknown-device");
  });
});
