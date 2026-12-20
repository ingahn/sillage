// Calls Claude to interpret one memory and returns a validated analysis.
// Throws AnalysisError with a code the HTTP handler turns into a response.
import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT, memoryMessage } from "./prompt.js";
import { toJsonSchema, validateAnalysis } from "../../js/memory-analysis-schema.js";

export const MODEL = "claude-opus-5-5";
// Low effort: a visitor waits on the page, and medium took 30 to 36 s per reading
// (Dec 20 2026), close to the 40 s timeout below. Shared with the song reader.
export const EFFORT = "low";

// The reading's JSON Schema goes to Claude as instructions, not as output_config.format.
// The API compiles a format schema into a grammar with an unpublished size limit, and the
// memory and song schemas are both over it (400 "The compiled grammar is too large"), so
// every request failed. Claude follows the schema from the instructions, and the strict
// validator checks every reply; anything that doesn't fit is invalid_output, which the page
// retries or answers with the on-device fallback.
export function replyFormat(schema) {
  return `Reply with exactly one JSON object and nothing else: no code fences, no commentary before or after it. The object must match this JSON Schema exactly. Every field is required, no other fields are allowed, every "enum" field takes one of its listed values, and numbers are between 0 and 1.\n\n${JSON.stringify(schema)}`;
}

// Reads the JSON object out of a reply, tolerating code fences or a stray line around it.
export function parseJsonReply(text) {
  const t = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = t.indexOf("{"), end = t.lastIndexOf("}");
  if (start < 0 || end < start) throw new SyntaxError("no JSON object in the reply");
  return JSON.parse(t.slice(start, end + 1));
}

const FORMAT = replyFormat(toJsonSchema());

export class AnalysisError extends Error {
  constructor(code, message, { retryable = true, status = 502 } = {}) {
    super(message);
    this.code = code;
    this.retryable = retryable;
    this.status = status;
  }
}

export function makeClient(env = {}) {
  // Timeout and retries are kept short because a visitor is waiting on the page. Two
  // attempts of 40 s stay inside the browser's 90 s limit (js/memory-client.js), so the
  // page hears the server's answer instead of giving up first.
  const options = { timeout: 40_000, maxRetries: 1 };
  return env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, ...options }) : new Anthropic(options);
}

export async function analyzeMemory(text, { client }) {
  let response;
  try {
    response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      // If a safety classifier declines, the API reruns the request on its recommended fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: EFFORT },
      system: [{ type: "text", text: `${SYSTEM_PROMPT}\n\n${FORMAT}`, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: memoryMessage(text) }],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) throw new AnalysisError("busy", "Too many memories are being read right now.", { status: 503 });
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) throw new AnalysisError("unavailable", "Memory reading is not set up on this server.", { retryable: false, status: 503 });
    if (err instanceof Anthropic.BadRequestError) throw new AnalysisError("analysis_failed", "The memory could not be read.", { status: 502 });
    if (err instanceof Anthropic.APIConnectionTimeoutError) throw new AnalysisError("timeout", "Reading the memory took too long.", { status: 504 });
    if (err instanceof Anthropic.APIError) throw new AnalysisError("analysis_failed", "The memory reader had a problem.", { status: 502 });
    // Raised before any request, for example when no API credentials are configured
    if (err instanceof Anthropic.AnthropicError) throw new AnalysisError("unavailable", "Memory reading is not set up on this server.", { retryable: false, status: 503 });
    throw err;
  }

  if (response.stop_reason === "refusal") {
    throw new AnalysisError("declined", "This memory could not be interpreted. Try describing it a little differently.", { retryable: false, status: 422 });
  }
  if (response.stop_reason === "max_tokens") throw new AnalysisError("incomplete", "The reading was cut short.");

  const textBlock = response.content.find(b => b.type === "text");
  if (!textBlock) throw new AnalysisError("analysis_failed", "The memory reader returned nothing.");
  let raw;
  try { raw = parseJsonReply(textBlock.text); }
  catch { throw new AnalysisError("invalid_output", "The memory reader returned something unreadable."); }

  const result = validateAnalysis(raw);
  if (!result.ok) throw new AnalysisError("invalid_output", "The memory reader returned an incomplete reading.");
  return { analysis: result.value, warnings: result.warnings, model: response.model };
}
