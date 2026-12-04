export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** Why a reply did not come; `budget_reached` and friends mean "not now". */
export class AiError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

/** Codes after which AI is off for a while: show the fallback, not a retry. */
export const AI_PAUSED_CODES = [
  "budget_reached",
  "insufficient_credits",
  "ai_disabled",
  "not_on_plan",
  "not_accepting",
];

export async function askAi(
  messages: AiMessage[],
  options: { maxTokens?: number; json?: boolean } = {},
): Promise<string> {
  let res: Response;
  try {
    res = await fetch("/__fabricate/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages,
        ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}),
        ...(options.json ? { response_format: { type: "json_object" } } : {}),
      }),
    });
  } catch {
    throw new AiError("unavailable", "Could not reach the assistant. Try again shortly.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const code: string = data?.error?.code ?? "unavailable";
    throw new AiError(code, data?.error?.message ?? "The assistant is unavailable right now.");
  }
  return data?.choices?.[0]?.message?.content ?? "";
}
