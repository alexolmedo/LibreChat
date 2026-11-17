/**
 * Default prompts for conversation-title generation.
 *
 * Titles appear in the sidebar, search results, and shared links, so the model
 * is asked for a neutral label rather than a summary that repeats sensitive
 * content from the conversation. An endpoint-level `titlePrompt` in
 * `librechat.yaml` still takes precedence over these defaults.
 */
export const DEFAULT_TITLE_PROMPT = `Generate a short, neutral, workplace-safe title for the conversation below.

Rules:
- Use 3 to 5 words in title case.
- Describe the task or topic, not the person.
- Omit names, companies, locations, contact details, account numbers, credentials, medical or legal details, political opinions, and other sensitive personal information.
- If the conversation is sensitive, use a generic label such as "Personal Question", "Document Review", or "General Inquiry".
- Do not reproduce unsafe, illegal, or explicit content; describe the underlying task generically.
- Return only the title, with no quotation marks or ending punctuation.

Conversation:
{convo}

Title:`;

/** Structured-output variants must also return the detected language. */
export const DEFAULT_STRUCTURED_TITLE_PROMPT = `Generate a short, neutral, workplace-safe title for the conversation below.

Rules:
- Use 3 to 5 words in title case.
- Describe the task or topic, not the person.
- Omit names, companies, locations, contact details, account numbers, credentials, medical or legal details, political opinions, and other sensitive personal information.
- If the conversation is sensitive, use a generic label such as "Personal Question", "Document Review", or "General Inquiry".
- Do not reproduce unsafe, illegal, or explicit content; describe the underlying task generically.

Also identify the language of the conversation.

Conversation:
{convo}`;

/** Renders the default completion prompt for callers that call a provider directly. */
export function buildTitlePrompt(conversation: string): string {
  return DEFAULT_TITLE_PROMPT.replace('{convo}', () => conversation);
}
