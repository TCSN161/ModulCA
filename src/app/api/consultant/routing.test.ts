// @vitest-environment node
import { describe, it, expect } from "vitest";
import { pickProviderChain, CHEAP_CHAIN, FREE_POOL } from "./routing";
import { costFromUsage, usageFromOpenAiShape, isPaidConsultantProvider } from "./pricing";
import { ALL_PROVIDERS } from "./providers";

describe("pickProviderChain", () => {
  it("cheap model is the default for paid plans", () => {
    const c = pickProviderChain("architect", false, "ok");
    expect(c.chain[0]).toBe("anthropic");
    expect(c.chain).not.toContain("anthropic-detailed");
    expect(c).toMatchObject({ detailed: false, capped: false });
  });

  it("detailed analysis puts Sonnet first, then the cheap chain", () => {
    const c = pickProviderChain("premium", true, "ok");
    expect(c.chain).toEqual(["anthropic-detailed", ...CHEAP_CHAIN]);
    expect(c.detailed).toBe(true);
  });

  it("over budget: detailed is switched off, cheap model still runs", () => {
    const c = pickProviderChain("architect", true, "over");
    expect(c.chain).toEqual([...CHEAP_CHAIN]);
    expect(c).toMatchObject({ detailed: false, capped: true });
  });

  it("at 2× budget: free pool only", () => {
    const c = pickProviderChain("architect", false, "hard");
    expect(c.chain).toEqual([...FREE_POOL]);
    expect(c.capped).toBe(true);
  });

  it("free plans: free pool only, detailed ignored", () => {
    expect(pickProviderChain("free", true, "ok").chain).toEqual([...FREE_POOL]);
  });

  it("every chain id exists and only free ids sit in the free pool", () => {
    for (const id of [...CHEAP_CHAIN, "anthropic-detailed"]) expect(ALL_PROVIDERS[id]).toBeDefined();
    for (const id of FREE_POOL) expect(isPaidConsultantProvider(id)).toBe(false);
    for (const id of ["anthropic", "anthropic-detailed", "mistral", "openai"]) expect(isPaidConsultantProvider(id)).toBe(true);
  });

  it("providers use the cheap / detailed Claude models", () => {
    expect(ALL_PROVIDERS.anthropic.model).toBe("claude-haiku-5-5");
    expect(ALL_PROVIDERS["anthropic-detailed"].model).toBe("claude-sonnet-5-5");
  });
});

describe("pricing", () => {
  it("Haiku answer costs ~$0.001, Sonnet ~20× more", () => {
    const u = { input: 5500, cacheRead: 2500, output: 1000 };
    const haiku = costFromUsage("claude-haiku-5-5", u)!;
    const sonnet = costFromUsage("claude-sonnet-5-5", u)!;
    expect(haiku).toBeCloseTo(0.001075, 6);
    expect(sonnet).toBeCloseTo(0.02125, 6);
  });

  it("unknown model → undefined (caller uses the estimate)", () => {
    expect(costFromUsage("openai/gpt-oss-120b", { input: 1, output: 1 })).toBeUndefined();
  });

  it("reads an OpenAI-compatible usage block", () => {
    expect(usageFromOpenAiShape({ usage: { prompt_tokens: 100, completion_tokens: 20, prompt_tokens_details: { cached_tokens: 40 } } }))
      .toEqual({ input: 60, cacheRead: 40, output: 20 });
    expect(usageFromOpenAiShape({})).toBeUndefined();
  });
});
