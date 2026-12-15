import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { geminiEngine, geminiAspect, geminiBody, inlineImage, GEMINI_IMAGE_MODEL } from "./gemini";
import {
  __resetGeminiBudget, geminiDenyReason, geminiImageSize, getGeminiBudgetState, recordGeminiSpend,
} from "./geminiBudget";
import { getFallbackChain } from "./chains";

const USER = "11111111-2222-3333-4444-555555555555";
const ENV = { GEMINI_IMAGE_API_KEY: "k", GEMINI_ALLOWED_USERS: ` ${USER.toUpperCase()} , other ` };
const req = { prompt: "turn this 3D view into a photo", width: 1536, height: 864, seed: "1", userId: USER };

function okResponse() {
  return new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: Buffer.from("x".repeat(9000)).toString("base64") } }] } }],
  }), { status: 200 });
}

beforeEach(() => __resetGeminiBudget());
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("gemini spend guard", () => {
  it("allows only allow-listed users with a key", () => {
    expect(geminiDenyReason(USER, ENV)).toBeNull();
    expect(geminiDenyReason("someone-else", ENV)).toBe("not-allowed");
    expect(geminiDenyReason(undefined, ENV)).toBe("not-allowed");
    expect(geminiDenyReason(USER, { GEMINI_IMAGE_API_KEY: "k" })).toBe("not-allowed");
    expect(geminiDenyReason(USER, { ...ENV, GEMINI_IMAGE_API_KEY: "" })).toBe("no-key");
  });

  it("obeys the kill switch", () => {
    expect(geminiDenyReason(USER, { ...ENV, AI_ENGINES_DISABLED: "gemini" })).toBe("disabled");
    expect(geminiDenyReason(USER, { ...ENV, ENGINE_GEMINI_DISABLED: "1" })).toBe("disabled");
  });

  it("stops at the monthly cap and resets next month", () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const dec = Date.UTC(2026, 11, 15);
    for (let i = 0; i < 3; i++) recordGeminiSpend(0.05, dec);
    expect(geminiDenyReason(USER, { ...ENV, GEMINI_MONTHLY_CAP: "3" }, dec)).toBe("monthly-cap");
    expect(geminiDenyReason(USER, { ...ENV, GEMINI_MONTHLY_CAP: "4" }, dec)).toBeNull();
    expect(geminiDenyReason(USER, { ...ENV, GEMINI_MONTHLY_CAP: "3" }, Date.UTC(2027, 0, 1))).toBeNull();
  });

  it("is in no automatic fallback chain", () => {
    for (const tier of ["guest_free", "free", "premium", "architect", "constructor", "other"]) {
      expect(getFallbackChain(tier, false)).not.toContain("gemini");
      expect(getFallbackChain(tier, true, { allowPaidText2img: true })).not.toContain("gemini");
    }
  });
});

describe("gemini request", () => {
  it("sends the 3D capture with the prompt, aspect and size", () => {
    const body = geminiBody({ ...req, baseImage: "data:image/jpeg;base64,QUJD" });
    const parts = body.contents[0].parts;
    expect(parts[0]).toEqual({ inlineData: { mimeType: "image/jpeg", data: "QUJD" } });
    expect(parts[1]).toEqual({ text: req.prompt });
    expect(body.generationConfig).toEqual({
      responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "16:9", imageSize: "2K" },
    });
    expect(geminiBody(req, false).generationConfig).toEqual({ responseModalities: ["IMAGE"] });
  });

  it("does not forbid people in the prompt", () => {
    expect(JSON.stringify(geminiBody(req))).not.toMatch(/people/i);
  });

  it("picks sizes and aspects", () => {
    expect(geminiImageSize(1024, 576)).toBe("1K");
    expect(geminiImageSize(1536, 864)).toBe("2K");
    expect(geminiAspect(1024, 1024)).toBe("1:1");
    expect(geminiAspect(768, 1024)).toBe("3:4");
    expect(inlineImage("QUJD")).toEqual({ mimeType: "image/png", data: "QUJD" });
  });
});

describe("geminiEngine", () => {
  it("never calls Google for a user who is not allow-listed", async () => {
    vi.stubEnv("GEMINI_IMAGE_API_KEY", "k");
    vi.stubEnv("GEMINI_ALLOWED_USERS", USER);
    vi.spyOn(console, "info").mockImplementation(() => {});
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await geminiEngine({ ...req, userId: "someone-else" })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renders for the allow-listed user, key in a header, and records the spend", async () => {
    vi.stubEnv("GEMINI_IMAGE_API_KEY", "k");
    vi.stubEnv("GEMINI_ALLOWED_USERS", USER);
    vi.spyOn(console, "info").mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValue(okResponse());
    vi.stubGlobal("fetch", fetchMock);
    const out = await geminiEngine(req);
    expect(out?.engine).toBe(GEMINI_IMAGE_MODEL);
    expect(out?.costUsd).toBeCloseTo(0.0504);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain("key=");
    expect(init.headers["x-goog-api-key"]).toBe("k");
    expect(getGeminiBudgetState().monthly.images).toBe(1);
  });

  it("parks after a billing error and then stops calling", async () => {
    vi.stubEnv("GEMINI_IMAGE_API_KEY", "k");
    vi.stubEnv("GEMINI_ALLOWED_USERS", USER);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValue(new Response("quota", { status: 429 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await geminiEngine(req)).toBeNull();
    expect(await geminiEngine(req)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
