import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AiError,
  StreamAccumulator,
  classifyFailure,
  complete,
  completeStream,
  describeFailure,
  resetCooldowns,
} from "./ai-provider.server";

const sse = (...objs: unknown[]) =>
  objs.map((o) => `data: ${JSON.stringify(o)}\n\n`).join("") + "data: [DONE]\n\n";
const delta = (d: unknown) => ({ choices: [{ delta: d }] });

describe("StreamAccumulator", () => {
  it("passes text on piece by piece and returns the whole", () => {
    const pieces: string[] = [];
    const acc = new StreamAccumulator((d) => pieces.push(d));
    for (const line of sse(
      delta({ content: "Hel" }),
      delta({ content: "lo " }),
      delta({ content: "there" }),
    ).split("\n"))
      acc.line(line);
    expect(pieces).toEqual(["Hel", "lo ", "there"]);
    expect(acc.reply()).toMatchObject({ text: "Hello there", toolCalls: [] });
  });

  it("puts a tool call back together from fragments", () => {
    const acc = new StreamAccumulator(() => {});
    const lines = sse(
      delta({
        tool_calls: [
          { index: 0, id: "c1", function: { name: "suggest_recipes", arguments: '{"recipes"' } },
        ],
      }),
      delta({ tool_calls: [{ index: 0, function: { arguments: ':[{"title":"x"}]}' } }] }),
    );
    for (const l of lines.split("\n")) acc.line(l);
    const r = acc.reply();
    expect(r.toolCalls).toHaveLength(1);
    expect(r.toolCalls[0]).toMatchObject({
      id: "c1",
      function: { name: "suggest_recipes", arguments: '{"recipes":[{"title":"x"}]}' },
    });
    expect(r.message.tool_calls).toHaveLength(1);
  });

  it("keeps several calls apart, and copes with a missing index", () => {
    const acc = new StreamAccumulator(() => {});
    const lines = sse(
      delta({ tool_calls: [{ id: "a", function: { name: "search_pantry", arguments: "{}" } }] }),
      delta({
        tool_calls: [
          { id: "b", function: { name: "cook_recipe", arguments: '{"recipe_id":"r1"}' } },
        ],
      }),
    );
    for (const l of lines.split("\n")) acc.line(l);
    expect(acc.reply().toolCalls.map((c) => c.function.name)).toEqual([
      "search_pantry",
      "cook_recipe",
    ]);
  });

  it("keeps the thought signature Gemini attaches to a call", () => {
    const acc = new StreamAccumulator(() => {});
    for (const l of sse(
      delta({
        tool_calls: [
          {
            index: 0,
            id: "a",
            extra_content: { google: { thought_signature: "sig" } },
            function: { name: "search_pantry", arguments: "{}" },
          },
        ],
      }),
    ).split("\n"))
      acc.line(l);
    expect(acc.reply().toolCalls[0]?.extra_content).toEqual({
      google: { thought_signature: "sig" },
    });
  });

  it("ignores comments, blank lines, [DONE] and broken JSON", () => {
    const acc = new StreamAccumulator(() => {});
    for (const l of [
      ": keep-alive",
      "",
      "data: [DONE]",
      "data: {broken",
      "event: x",
      'data: {"choices":[]}',
    ])
      acc.line(l);
    expect(acc.reply()).toMatchObject({ text: "", toolCalls: [] });
  });

  it("drops a call without a name", () => {
    const acc = new StreamAccumulator(() => {});
    for (const l of sse(
      delta({ tool_calls: [{ index: 0, id: "a", function: { arguments: "{}" } }] }),
    ).split("\n"))
      acc.line(l);
    expect(acc.reply().toolCalls).toEqual([]);
  });
});

describe("requests to the provider", () => {
  const original = { ...process.env };
  let bodies: Record<string, unknown>[];

  function mockFetch(respond: (n: number) => Response) {
    bodies = [];
    let n = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        bodies.push(JSON.parse(String(init.body)) as Record<string, unknown>);
        return respond(n++);
      }),
    );
  }
  const json = (content: string) =>
    new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });

  beforeEach(() => {
    resetCooldowns();
    process.env["AI_API_KEY"] = "test-key";
    delete process.env["AI_PROVIDER"];
    delete process.env["AI_REASONING"];
    delete process.env["AI_MODEL"];
    delete process.env["AI_FALLBACK_MODEL"];
    process.env["AI_RETRY_BASE_MS"] = "1"; // no real waiting in tests
  });
  afterEach(() => {
    process.env = { ...original };
    vi.unstubAllGlobals();
  });

  it("asks Gemini to think little by default", async () => {
    mockFetch(() => json("hi"));
    await complete([{ role: "user", content: "x" }]);
    expect(bodies[0]?.["reasoning_effort"]).toBe("low");
    expect(bodies[0]).not.toHaveProperty("stream");
  });

  it("takes the effort from AI_REASONING, and sends none when it is off", async () => {
    process.env["AI_REASONING"] = "minimal";
    mockFetch(() => json("hi"));
    await complete([{ role: "user", content: "x" }]);
    expect(bodies[0]?.["reasoning_effort"]).toBe("minimal");
    process.env["AI_REASONING"] = "off";
    await complete([{ role: "user", content: "x" }]);
    expect(bodies[1]).not.toHaveProperty("reasoning_effort");
  });

  it("sends no reasoning setting to other providers unless asked", async () => {
    process.env["AI_PROVIDER"] = "openai-compatible";
    process.env["AI_BASE_URL"] = "http://localhost:1/v1";
    process.env["AI_MODEL"] = "m";
    mockFetch(() => json("hi"));
    await complete([{ role: "user", content: "x" }]);
    expect(bodies[0]).not.toHaveProperty("reasoning_effort");
  });

  it("retries once without the setting when the model rejects it", async () => {
    mockFetch((n) =>
      n === 0 ? new Response("Unsupported value: reasoning_effort", { status: 400 }) : json("ok"),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await complete([{ role: "user", content: "x" }])).text).toBe("ok");
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toHaveProperty("reasoning_effort");
    expect(bodies[1]).not.toHaveProperty("reasoning_effort");
  });

  const QUOTA = JSON.stringify({
    error: {
      code: 429,
      message:
        "You exceeded your current quota ... generate_content_free_tier_input_token_count, limit: 0, model: gemini-4-carbon",
    },
  });
  const PER_MINUTE = JSON.stringify({
    error: {
      code: 429,
      message: "Quota exceeded for metric ...GenerateRequestsPerMinute... Please retry in 0.01s.",
    },
  });
  const modelsOf = () => bodies.map((b) => b["model"]);

  it("retries a busy provider with a wait in between, then succeeds", async () => {
    mockFetch((n) => (n < 2 ? new Response(PER_MINUTE, { status: 429 }) : json("ok")));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await complete([{ role: "user", content: "x" }])).text).toBe("ok");
    expect(bodies).toHaveLength(3);
    expect(new Set(modelsOf()).size).toBe(1); // still the main model
  });

  it("retries overload (503) and network errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch((n) => (n === 0 ? new Response("unavailable", { status: 503 }) : json("ok")));
    expect((await complete([{ role: "user", content: "x" }])).text).toBe("ok");
    expect(bodies).toHaveLength(2);
    bodies = [];
    let n = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        if (n++ === 0) throw new TypeError("fetch failed");
        return json("ok");
      }),
    );
    expect((await complete([{ role: "user", content: "x" }])).text).toBe("ok");
  });

  it("goes straight to the fallback model when the main one has no quota (no pointless retries)", async () => {
    process.env["AI_MODEL"] = "gemini-4-carbon";
    mockFetch((n) => (n === 0 ? new Response(QUOTA, { status: 429 }) : json("from fallback")));
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await complete([{ role: "user", content: "x" }])).text).toBe("from fallback");
    expect(modelsOf()).toEqual(["gemini-4-carbon", "gemini-3.6-flash"]);
  });

  it("uses AI_FALLBACK_MODEL when it is set, and none when it is off", async () => {
    process.env["AI_MODEL"] = "gemini-4-carbon";
    process.env["AI_FALLBACK_MODEL"] = "my-other-model";
    mockFetch((n) => (n === 0 ? new Response(QUOTA, { status: 429 }) : json("ok")));
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await complete([{ role: "user", content: "x" }]);
    expect(modelsOf()).toEqual(["gemini-4-carbon", "my-other-model"]);
    process.env["AI_FALLBACK_MODEL"] = "off";
    mockFetch(() => new Response(QUOTA, { status: 429 }));
    await expect(complete([{ role: "user", content: "x" }])).rejects.toThrow(/no quota left/);
    expect(bodies).toHaveLength(1);
  });

  it("falls back after the main model keeps failing, and says what happened when both fail", async () => {
    mockFetch(() => new Response("down", { status: 503 }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const err = await complete([{ role: "user", content: "x" }]).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AiError);
    expect((err as Error).message).toMatch(/overloaded.*HTTP 503/);
    expect(bodies).toHaveLength(6); // 3 tries on each of the two models
    expect(new Set(modelsOf()).size).toBe(2);
  });

  it("names the model, the status and what to change when there is no quota anywhere", async () => {
    process.env["AI_MODEL"] = "gemini-4-carbon";
    mockFetch(() => new Response(QUOTA, { status: 429 }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const err = (await complete([{ role: "user", content: "x" }]).catch(
      (e: unknown) => e,
    )) as Error;
    expect(err.message).toMatch(/gemini-4-carbon/);
    expect(err.message).toMatch(/HTTP 429/);
    expect(err.message).toMatch(/AI_MODEL/);
    expect(err.message).not.toMatch(/test-key/);
    expect(err.message).toMatch(/fallback model "gemini-3.6-flash" failed too \(quota, HTTP 429\)/);
    expect(bodies).toHaveLength(2); // one try per model: a quota error is not retried
  });

  it("stops at once on a rejected key, without a fallback", async () => {
    mockFetch(() => new Response("bad key", { status: 401 }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(complete([{ role: "user", content: "x" }])).rejects.toThrow(/key was rejected/);
    expect(bodies).toHaveLength(1);
  });

  it("gives up on a request that never answers", async () => {
    process.env["AI_TIMEOUT_MS"] = "20";
    process.env["AI_FALLBACK_MODEL"] = "off";
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_u: string, init: RequestInit) =>
          new Promise((_res, rej) =>
            init.signal?.addEventListener("abort", () =>
              rej(new DOMException("aborted", "AbortError")),
            ),
          ),
      ),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(complete([{ role: "user", content: "x" }])).rejects.toThrow(
      /did not answer in time/,
    );
  });

  it("logs the status and the provider's message but never the key", async () => {
    mockFetch(() => new Response(QUOTA, { status: 429 }));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await complete([{ role: "user", content: "x" }]).catch(() => {});
    const text = log.mock.calls.map((c) => c.join(" ")).join("\n");
    expect(text).toMatch(/status=429/);
    expect(text).toMatch(/limit: 0/);
    expect(text).not.toMatch(/test-key/);
  });

  it("streams: asks for a stream and hands text over as it arrives", async () => {
    const enc = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        const all = enc.encode(sse(delta({ content: "Hi" }), delta({ content: " there" })));
        c.enqueue(all.slice(0, 20)); // a line cut in two
        c.enqueue(all.slice(20));
        c.close();
      },
    });
    mockFetch(() => new Response(body, { status: 200 }));
    const pieces: string[] = [];
    const reply = await completeStream([{ role: "user", content: "x" }], undefined, (d) =>
      pieces.push(d),
    );
    expect(bodies[0]?.["stream"]).toBe(true);
    expect(pieces.join("")).toBe("Hi there");
    expect(reply.text).toBe("Hi there");
  });
});

describe("other providers, cool-down and the light model", () => {
  const original = { ...process.env };
  let calls: { url: string; body: Record<string, unknown>; auth: string }[];
  const QUOTA = JSON.stringify({
    error: { code: 429, message: "You exceeded your current quota ... limit: 0" },
  });
  const QUOTA_6H = JSON.stringify({
    error: {
      code: 429,
      message: "Quota exceeded for metric GenerateRequestsPerDay. Please retry in 6h0m0s.",
    },
  });
  const ok = (content: string) =>
    new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
  const user = [{ role: "user" as const, content: "x" }];

  function mock(respond: (url: string, n: number) => Response) {
    calls = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({
          url,
          body: JSON.parse(String(init.body)) as Record<string, unknown>,
          auth: String((init.headers as Record<string, string>)["Authorization"]),
        });
        return respond(url, calls.length - 1);
      }),
    );
  }
  const GEMINI = "generativelanguage.googleapis.com";
  const isGemini = (u: string) => u.includes(GEMINI);

  beforeEach(() => {
    resetCooldowns();
    for (const k of Object.keys(process.env)) if (/^AI_/.test(k)) delete process.env[k];
    process.env["AI_API_KEY"] = "gem-key";
    process.env["AI_RETRY_BASE_MS"] = "1";
    process.env["AI_FB1_BASE_URL"] = "https://free.example/v1";
    process.env["AI_FB1_API_KEY"] = "fb-key";
    process.env["AI_FB1_MODEL"] = "llama-free";
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    process.env = { ...original };
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("answers from the other provider when Gemini has no quota, with that provider's key and no reasoning setting", async () => {
    mock((url) => (isGemini(url) ? new Response(QUOTA, { status: 429 }) : ok("from free")));
    expect((await complete(user)).text).toBe("from free");
    const last = calls[calls.length - 1]!;
    expect(last.url).toBe("https://free.example/v1/chat/completions");
    expect(last.auth).toBe("Bearer fb-key");
    expect(last.body["model"]).toBe("llama-free");
    expect(last.body).not.toHaveProperty("reasoning_effort");
    expect(calls.slice(0, -1).every((c) => c.auth === "Bearer gem-key")).toBe(true);
  });

  it("skips a model with no quota on the next call (no waiting for it again)", async () => {
    mock((url) => (isGemini(url) ? new Response(QUOTA, { status: 429 }) : ok("from free")));
    await complete(user);
    const before = calls.length;
    await complete(user);
    expect(calls.slice(before).map((c) => c.url)).toEqual([
      "https://free.example/v1/chat/completions",
    ]);
  });

  it("asks Gemini again once the cool-down is over (the provider named a short wait)", async () => {
    vi.useFakeTimers();
    try {
      mock((url) =>
        isGemini(url)
          ? new Response(JSON.stringify({ error: { message: "per day. Please retry in 3m0s." } }), {
              status: 429,
            })
          : ok("from free"),
      );
      await complete(user);
      const before = calls.length;
      vi.setSystemTime(Date.now() + 4 * 60_000);
      mock((url) => (isGemini(url) ? ok("gemini again") : ok("from free")));
      expect((await complete(user)).text).toBe("gemini again");
      expect(before).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("with no other provider, a quota error is still retried on the next call (no lock-out)", async () => {
    for (const k of ["AI_FB1_BASE_URL", "AI_FB1_API_KEY", "AI_FB1_MODEL"]) delete process.env[k];
    process.env["AI_FALLBACK_MODEL"] = "off";
    mock(() => new Response(QUOTA, { status: 429 }));
    await expect(complete(user)).rejects.toThrow(/no quota/);
    mock(() => ok("back"));
    expect((await complete(user)).text).toBe("back");
  });

  it("tells the page when asking again can work (retryAt) once every provider is out of quota", async () => {
    mock(() => new Response(QUOTA_6H, { status: 429 }));
    const t0 = Date.now();
    const err = (await complete(user).catch((e: unknown) => e)) as AiError;
    expect(err).toBeInstanceOf(AiError);
    expect(err.kind).toBe("quota");
    expect(err.retryAt).toBeGreaterThan(t0 + 5.9 * 3_600_000);
    expect(err.retryAt).toBeLessThan(t0 + 6.1 * 3_600_000);
  });

  it("gives no retryAt when the failure is an outage, not a quota", async () => {
    mock(() => new Response("down", { status: 503 }));
    const err = (await complete(user).catch((e: unknown) => e)) as AiError;
    expect(err.kind).toBe("overloaded");
    expect(err.retryAt).toBeUndefined();
  });

  it("leaves Gemini's thought signature out of the history sent to another provider", async () => {
    const history = [
      { role: "user" as const, content: "x" },
      {
        role: "assistant" as const,
        content: null,
        tool_calls: [
          {
            id: "a",
            type: "function" as const,
            function: { name: "t", arguments: "{}" },
            extra_content: { google: { thought_signature: "sig" } },
          },
        ],
      },
      { role: "tool" as const, tool_call_id: "a", content: "{}" },
    ];
    mock((url) => (isGemini(url) ? new Response(QUOTA, { status: 429 }) : ok("fine")));
    await complete(history);
    expect(JSON.stringify(calls[0]!.body)).toContain("thought_signature");
    expect(JSON.stringify(calls[calls.length - 1]!.body)).not.toContain("thought_signature");
  });

  it("a rejected key of another provider does not hide the real problem", async () => {
    mock((url) =>
      isGemini(url) ? new Response(QUOTA, { status: 429 }) : new Response("bad", { status: 401 }),
    );
    const err = (await complete(user).catch((e: unknown) => e)) as AiError;
    expect(err.message).toMatch(/no quota left/);
    expect(err.message).toMatch(/provider fb1/);
  });

  it("ignores a half-filled provider", async () => {
    delete process.env["AI_FB1_API_KEY"];
    mock(() => new Response(QUOTA, { status: 429 }));
    await expect(complete(user)).rejects.toThrow(/no quota/);
    expect(calls.every((c) => isGemini(c.url))).toBe(true);
  });

  it("uses the light model for a light call, and falls back to the main model when it is missing", async () => {
    process.env["AI_LIGHT_MODEL"] = "tiny-model";
    mock(() => ok("ok"));
    await complete(user, undefined, { tier: "light" });
    await complete(user);
    expect(calls.map((c) => c.body["model"])).toEqual(["tiny-model", "gemini-3.6-flash"]);
    mock((_u, n) => (n === 0 ? new Response(QUOTA, { status: 429 }) : ok("ok")));
    await complete(user, undefined, { tier: "light" });
    expect(calls.map((c) => c.body["model"])).toEqual(["tiny-model", "gemini-3.6-flash"]);
  });

  it("tells which provider answered, and keeps a pinned provider first so a tool conversation does not jump back", async () => {
    mock((url) => (isGemini(url) ? new Response(QUOTA, { status: 429 }) : ok("from free")));
    const first = await complete(user);
    expect(first.via).toBe("fb1");
    resetCooldowns(); // Gemini would be asked first again ...
    mock(() => ok("any"));
    await complete(user);
    expect(isGemini(calls[0]!.url)).toBe(true);
    await complete(user, undefined, { pin: first.via });
    expect(calls[calls.length - 1]!.url).toBe("https://free.example/v1/chat/completions"); // ... unless pinned
    const gem = await complete(user, undefined, { pin: "main" });
    expect(gem.via).toBe("main");
  });

  it("a pin that does not exist is ignored", async () => {
    mock(() => ok("ok"));
    expect((await complete(user, undefined, { pin: "fb9" })).via).toBe("main");
  });

  it("the light call uses the main model when no light model is set", async () => {
    mock(() => ok("ok"));
    await complete(user, undefined, { tier: "light" });
    expect(calls[0]!.body["model"]).toBe("gemini-3.6-flash");
  });
});

describe("classifyFailure", () => {
  it("tells a missing allowance from a per-minute limit", () => {
    expect(
      classifyFailure(429, "exceeded your current quota ... free_tier ... limit: 0").kind,
    ).toBe("quota");
    expect(classifyFailure(429, "Quota exceeded for metric GenerateRequestsPerDay").kind).toBe(
      "quota",
    );
    expect(
      classifyFailure(429, "Quota exceeded ... PerMinute ... limit: 5, retry in 12s").kind,
    ).toBe("rate");
    expect(classifyFailure(429, "slow down").kind).toBe("rate");
  });
  it("treats Google's real free-tier answer as no quota, even though it also says 'per minute'", () => {
    const real =
      "You exceeded your current quota.\n* Quota exceeded for metric: ..._free_tier_requests, limit: 0, model: gemini-4-carbon, description: Generate content requests per minute limit exceeded on Free Tier.\nPlease retry in 6h44m55.256681474s.";
    expect(classifyFailure(429, real).kind).toBe("quota");
    expect(classifyFailure(429, "limit: 5 per minute. Please retry in 2m30s.").kind).toBe("quota");
    const short = classifyFailure(429, "limit: 5 per minute. Please retry in 12.5s.");
    expect(short.kind).toBe("rate");
    expect(short.retryAfterMs).toBe(12500);
  });
  it("sorts the other statuses", () => {
    expect(classifyFailure(503, "").kind).toBe("overloaded");
    expect(classifyFailure(500, "").kind).toBe("overloaded");
    expect(classifyFailure(401, "").kind).toBe("auth");
    expect(classifyFailure(403, "").kind).toBe("auth");
    expect(classifyFailure(404, "models/x is not found").kind).toBe("model");
    expect(classifyFailure(400, "model is not supported").kind).toBe("model");
    expect(classifyFailure(400, "bad json").kind).toBe("other");
  });
  it("reads Retry-After in seconds", () => {
    expect(classifyFailure(429, "x", "7").retryAfterMs).toBe(7000);
    expect(classifyFailure(429, "x", "soon").retryAfterMs).toBeNull();
  });
  it("describes each kind with the status code where there is one", () => {
    expect(describeFailure(classifyFailure(429, "limit: 0"), "m")).toMatch(
      /"m".*HTTP 429.*AI_MODEL/,
    );
    expect(describeFailure(classifyFailure(503, ""), "m")).toMatch(/HTTP 503/);
  });
});
