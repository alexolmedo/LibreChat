import path from 'node:path';
import { ToolMessage } from '@langchain/core/messages';
import { GraphEvents, Providers, StepTypes } from '@librechat/agents';

type ServerToolResult = (args: {
  graph: unknown;
  content: unknown;
  metadata?: Record<string, unknown>;
  agentContext: { provider: string };
}) => Promise<boolean>;

type ToolEndData = {
  input: Record<string, unknown>;
  output: ToolMessage;
};

/**
 * `handleServerToolResult` is internal to `@librechat/agents`, but the installed
 * build is the code the API runs. This deep require guards the local patch that
 * completes a native web search the provider rejected; drop it once the fix is
 * released upstream.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { handleServerToolResult } = require(
  path.join(path.dirname(require.resolve('@librechat/agents')), 'tools', 'handlers.cjs'),
) as { handleServerToolResult: ServerToolResult };

const callId = 'call_00_test';

describe('native web search error result', () => {
  it('completes the rejected search call with an error tool result', async () => {
    const handle = jest.fn().mockResolvedValue(undefined);
    const graph = {
      toolCallStepIds: new Map([[callId, 'step-1']]),
      getRunStep: jest.fn().mockReturnValue({
        type: StepTypes.TOOL_CALLS,
        stepDetails: {
          type: StepTypes.TOOL_CALLS,
          tool_calls: [
            {
              id: callId,
              name: 'web_search',
              args: { query: 'next player smb' },
              type: 'tool_call',
            },
          ],
        },
      }),
      handlerRegistry: { getHandler: jest.fn().mockReturnValue({ handle }) },
      invokedToolIds: new Set<string>(),
    };

    const result = await handleServerToolResult({
      graph,
      content: [
        {
          type: 'web_search_tool_result',
          tool_use_id: callId,
          content: [
            {
              type: 'web_search_tool_result_error',
              error_code: 'max_uses_exceeded',
            },
          ],
        },
      ],
      agentContext: { provider: Providers.ANTHROPIC },
    });

    expect(result).toBe(true);
    expect(graph.invokedToolIds.has(callId)).toBe(true);
    expect(handle).toHaveBeenCalledTimes(1);

    const [event, data] = handle.mock.calls[0] as [string, ToolEndData];
    expect(event).toBe(GraphEvents.TOOL_END);
    expect(data.input).toEqual({ query: 'next player smb' });
    expect(data.output).toBeInstanceOf(ToolMessage);
    expect(data.output.tool_call_id).toBe(callId);
    expect(data.output.content).toContain('max_uses_exceeded');
  });
});
