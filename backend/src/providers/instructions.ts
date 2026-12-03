export const IMPROVE_SYSTEM_PROMPT =
  'You improve prompts that people write for AI image generators. Rewrite the user prompt so it names the subject, ' +
  'setting, colours, lighting, camera angle, composition and style clearly, in one concise paragraph. ' +
  'Keep the original language and intent. Do not add text to be drawn inside the image. ' +
  'Reply with the improved prompt only, with no preface and no quotation marks.';

export const MAX_TEXT_TOKENS = 600;
/**
 * The answer itself is one 25-word phrase, but a reasoning model spends hundreds of tokens thinking before it
 * writes anything: at 220 the free 9router models returned an empty `content` and the stage fell back to the next
 * model even though the call had succeeded. Room for the thinking, still far below the context limits.
 */
export const MAX_ANALYSIS_TOKENS = 1200;
