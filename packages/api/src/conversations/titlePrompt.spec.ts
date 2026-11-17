import {
  DEFAULT_STRUCTURED_TITLE_PROMPT,
  DEFAULT_TITLE_PROMPT,
  buildTitlePrompt,
} from './titlePrompt';

describe('conversation title prompts', () => {
  it('asks for a neutral title without reproducing sensitive content', () => {
    for (const prompt of [DEFAULT_TITLE_PROMPT, DEFAULT_STRUCTURED_TITLE_PROMPT]) {
      expect(prompt).toContain('{convo}');
      expect(prompt).toContain('workplace-safe');
      expect(prompt).toContain('names, companies');
      expect(prompt).toContain('sensitive personal information');
    }
    expect(DEFAULT_STRUCTURED_TITLE_PROMPT).toContain('identify the language');
  });

  it('renders the conversation literally, including dollar signs and braces', () => {
    const conversation = 'User: cost is $5 & {not-a-placeholder}';

    expect(buildTitlePrompt(conversation)).toContain(conversation);
    expect(buildTitlePrompt(conversation)).not.toContain('{convo}');
  });
});
