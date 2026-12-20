// Calls Claude for an original interpretation of one recording and returns a validated
// reading. Reuses the memory reader's client, model, error codes and fallback settings
// (server/memory-analysis/analyze.js), so there is one Claude backend.
import Anthropic from "@anthropic-ai/sdk";
import { MODEL, EFFORT, AnalysisError, replyFormat, parseJsonReply } from "../memory-analysis/analyze.js";
import { SONG_SYSTEM_PROMPT, songMessage } from "./prompt.js";
import { songJsonSchema, validateSongReading } from "../../js/song-interpretation-schema.js";

// The schema goes in the instructions; see replyFormat in server/memory-analysis/analyze.js.
const FORMAT = replyFormat(songJsonSchema());

export async function interpretSong(recording, { client }) {
  let response;
  try {
    response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 12000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: EFFORT },
      system: [{ type: "text", text: `${SONG_SYSTEM_PROMPT}\n\n${FORMAT}`, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: songMessage(recording) }],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) throw new AnalysisError("busy", "Too many songs are being read right now.", { status: 503 });
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) throw new AnalysisError("unavailable", "Song reading is not set up on this server.", { retryable: false, status: 503 });
    if (err instanceof Anthropic.APIConnectionTimeoutError) throw new AnalysisError("timeout", "Reading the song took too long.", { status: 504 });
    if (err instanceof Anthropic.APIError) throw new AnalysisError("analysis_failed", "The song reader had a problem.", { status: 502 });
    if (err instanceof Anthropic.AnthropicError) throw new AnalysisError("unavailable", "Song reading is not set up on this server.", { retryable: false, status: 503 });
    throw err;
  }
  if (response.stop_reason === "refusal") throw new AnalysisError("declined", "This song could not be interpreted.", { retryable: false, status: 422 });
  if (response.stop_reason === "max_tokens") throw new AnalysisError("incomplete", "The reading was cut short.");
  const textBlock = response.content.find(b => b.type === "text");
  if (!textBlock) throw new AnalysisError("analysis_failed", "The song reader returned nothing.");
  let raw;
  try { raw = parseJsonReply(textBlock.text); } catch { throw new AnalysisError("invalid_output", "The song reader returned something unreadable."); }
  const result = validateSongReading(raw);
  if (!result.ok) throw new AnalysisError("invalid_output", "The song reader returned an incomplete reading.");
  return { reading: result.value, warnings: result.warnings, model: response.model };
}
