import type { DeleteMessageSubtreeDeps, DeleteMessageSubtreeInput } from './delete';
import { deleteMessageSubtree } from './delete';

const input: DeleteMessageSubtreeInput = {
  user: 'user-1',
  conversationId: 'convo-1',
  messageId: 'message-1',
};

function createDeps(result: string[] | null): jest.Mocked<DeleteMessageSubtreeDeps> {
  return { deleteMessageSubtree: jest.fn().mockResolvedValue(result) };
}

describe('deleteMessageSubtree', () => {
  it('returns the deleted ids on success', async () => {
    const deps = createDeps(['message-1', 'message-2']);

    await expect(deleteMessageSubtree(deps, input)).resolves.toEqual({
      ok: true,
      deletedMessageIds: ['message-1', 'message-2'],
    });
    expect(deps.deleteMessageSubtree).toHaveBeenCalledWith(input);
  });

  it('reports an absent root as not_found', async () => {
    const deps = createDeps(null);

    await expect(deleteMessageSubtree(deps, input)).resolves.toEqual({
      ok: false,
      error: { code: 'not_found' },
    });
  });

  it('propagates database failures', async () => {
    const error = new Error('database unavailable');
    const deps: jest.Mocked<DeleteMessageSubtreeDeps> = {
      deleteMessageSubtree: jest.fn().mockRejectedValue(error),
    };

    await expect(deleteMessageSubtree(deps, input)).rejects.toThrow(error);
  });
});
