export interface DeleteMessageSubtreeInput {
  user: string;
  conversationId: string;
  messageId: string;
}

export interface DeleteMessageSubtreeDeps {
  /** Deletes the message and its descendants, returning their ids; `null` when absent. */
  deleteMessageSubtree: (input: DeleteMessageSubtreeInput) => Promise<string[] | null>;
}

export type DeleteMessageSubtreeResult =
  | { ok: true; deletedMessageIds: string[] }
  | { ok: false; error: { code: 'not_found' } };

/**
 * Deletes one message and every branch descending from it.
 *
 * A root that is absent, belongs to another conversation, or belongs to another
 * user is reported as `not_found` rather than distinguished: the id is supplied
 * by the caller, so a different answer would disclose whether it exists.
 */
export async function deleteMessageSubtree(
  deps: DeleteMessageSubtreeDeps,
  input: DeleteMessageSubtreeInput,
): Promise<DeleteMessageSubtreeResult> {
  const deletedMessageIds = await deps.deleteMessageSubtree(input);
  if (deletedMessageIds == null) {
    return { ok: false, error: { code: 'not_found' } };
  }
  return { ok: true, deletedMessageIds };
}
