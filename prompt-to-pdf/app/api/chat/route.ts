import { anthropic } from "@ai-sdk/anthropic";
import { convertToModelMessages, isStepCount, streamText, type UIMessage } from "ai";
import { systemPrompt } from "@/lib/generated/system-prompt";
import { tools } from "@/lib/render-pdf-tool";

export async function POST(request: Request) {
  const body = (await request.json()) as { messages: UIMessage[] };
  const result = streamText({
    model: anthropic(process.env.ANTHROPIC_MODEL ?? "claude-haiku-5-5"),
    instructions: systemPrompt,
    messages: await convertToModelMessages(body.messages, { tools }),
    tools,
    stopWhen: isStepCount(5),
    maxOutputTokens: 64000,
    providerOptions: { anthropic: { effort: "medium" } },
  });
  // The chat shows the provider's error text, such as a missing ANTHROPIC_API_KEY, instead of a generic message.
  return result.toUIMessageStreamResponse({ onError: (error) => (error instanceof Error ? error.message : String(error)) });
}
