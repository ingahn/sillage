// Calls Claude to interpret one memory and returns a validated analysis.
// Throws AnalysisError with a code the HTTP handler turns into a response.
import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT, memoryMessage } from "./prompt.js";
import { toJsonSchema, validateAnalysis } from "../../js/memory-analysis-schema.js";

export const MODEL = "claude-opus-5-5";
const SCHEMA = toJsonSchema();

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
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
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
  try { raw = JSON.parse(textBlock.text); }
  catch { throw new AnalysisError("invalid_output", "The memory reader returned something unreadable."); }

  const result = validateAnalysis(raw);
  if (!result.ok) throw new AnalysisError("invalid_output", "The memory reader returned an incomplete reading.");
  return { analysis: result.value, warnings: result.warnings, model: response.model };
}
