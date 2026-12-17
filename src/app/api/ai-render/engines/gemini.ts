/**
 * Google Gemini image engine ("Nano Banana", gemini-nano-banana-2.1).
 *
 * PAID ONLY (checked 15 Dec 2026 on the Gemini API pricing page): image output
 * has no free tier, ≈ $0.034 per 1K image, ≈ $0.05 per 2K image. Every call
 * passes the spend guard in ./geminiBudget.ts (explicit choice, allow-listed
 * user or plan quota, monthly cap, kill switch). The engine is in NO automatic chain.
 * Plan users: per-account monthly quota in Supabase (shared/server/paidImageQuota.ts).
 *
 * text2img: prompt only. img2img: the 3D capture (baseImage) is sent with
 * the prompt, so the model edits the 3D view and keeps camera + geometry.
 *
 * Requires GEMINI_IMAGE_API_KEY (its own paid project; sent as the x-goog-api-key header, never in the URL).
 */

import type { AiRenderEngine, AiRenderRequest, AiRenderResult } from "./types";
import {
  geminiAccessPath, geminiDenyReason, geminiImageSize, geminiKey, geminiPriceUsd, isGeminiParkStatus, parkGemini, recordGeminiSpend,
} from "./geminiBudget";
import { checkPaidImageQuota, recordPaidImage } from "@/shared/server/paidImageQuota";
import { devLog } from "@/shared/lib/devLog";

/** Stable on the models page, 15 Dec 2026. */
export const GEMINI_IMAGE_MODEL = "gemini-nano-banana-2.1";
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_IMAGE_MODEL}:generateContent`;

const ASPECTS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"] as const;

/** Closest supported aspect ratio for the requested size. */
export function geminiAspect(w: number, h: number): (typeof ASPECTS)[number] {
  const r = w > 0 && h > 0 ? w / h : 16 / 9;
  let best: (typeof ASPECTS)[number] = "16:9";
  let diff = Infinity;
  for (const a of ASPECTS) {
    const [x, y] = a.split(":").map(Number);
    const d = Math.abs(Math.log(r / (x / y)));
    if (d < diff) { diff = d; best = a; }
  }
  return best;
}

/** Split a base64 image (data-URI prefix allowed) into mime + raw data. */
export function inlineImage(b64: string): { mimeType: string; data: string } {
  const m = /^data:(image\/[a-z+]+);base64,/i.exec(b64);
  return m ? { mimeType: m[1].toLowerCase(), data: b64.slice(m[0].length) } : { mimeType: "image/png", data: b64 };
}

/** generateContent body; `withImageConfig=false` is the retry for older API shapes. */
export function geminiBody(req: AiRenderRequest, withImageConfig = true) {
  const parts: Array<Record<string, unknown>> = [];
  if (req.baseImage) parts.push({ inlineData: inlineImage(req.baseImage) });
  parts.push({ text: req.prompt.slice(0, 4000) });
  return {
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseModalities: ["IMAGE"],
      ...(withImageConfig ? {
        imageConfig: { aspectRatio: geminiAspect(req.width, req.height), imageSize: geminiImageSize(req.width, req.height) },
      } : {}),
    },
  };
}

async function call(key: string, body: unknown): Promise<Response> {
  return fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
  });
}

export const geminiEngine: AiRenderEngine = async (
  req: AiRenderRequest
): Promise<AiRenderResult | null> => {
  const deny = geminiDenyReason(req.userId, process.env, Date.now(), req.tier);
  if (deny) {
    // Always logged: an explicit Gemini request that the guard refused.
    console.info(`[gemini] blocked by spend guard: ${deny}`);
    return null;
  }
  if (geminiAccessPath(req.userId, req.tier) === "plan") {
    const q = await checkPaidImageQuota(req.userId, req.tier);
    if (!q.allowed) {
      console.info(`[gemini] blocked by spend guard: plan-quota (${q.used ?? "?"}/${q.quota})`);
      return null; // the route falls back to the free engines
    }
  }
  const key = geminiKey();
  const startMs = Date.now();
  try {
    devLog(`[gemini] ${GEMINI_IMAGE_MODEL} ${req.baseImage ? "img2img" : "text2img"}...`);
    let response = await call(key, geminiBody(req));
    if (response.status === 400) {
      const t = await response.text().catch(() => "");
      if (!/imageConfig|image_config|imageSize|aspectRatio/i.test(t)) {
        console.error(`[gemini] API error 400:`, t.slice(0, 300));
        return null;
      }
      response = await call(key, geminiBody(req, false)); // older shape: no imageConfig
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error(`[gemini] API error ${response.status}:`, errText.slice(0, 300));
      if (isGeminiParkStatus(response.status)) parkGemini();
      return null;
    }

    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find(
      (p: { inlineData?: { mimeType?: string; data?: string } }) =>
        p?.inlineData?.mimeType?.startsWith("image/") && p.inlineData.data
    );
    const b64 = imagePart?.inlineData?.data;
    if (!b64) {
      console.error(`[gemini] No image in response (finishReason: ${data?.candidates?.[0]?.finishReason || "unknown"})`);
      return null;
    }

    const costUsd = geminiPriceUsd(geminiImageSize(req.width, req.height));
    recordGeminiSpend(costUsd);
    await recordPaidImage(req.userId);
    return {
      buffer: Buffer.from(b64, "base64"),
      contentType: imagePart?.inlineData?.mimeType || "image/png",
      engine: GEMINI_IMAGE_MODEL,
      costUsd,
      latencyMs: Date.now() - startMs,
      prompt: req.prompt,
    };
  } catch (err) {
    console.error("[gemini] Error:", err);
    return null;
  }
};
