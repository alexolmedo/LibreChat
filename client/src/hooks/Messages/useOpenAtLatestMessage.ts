import { useLayoutEffect, useRef } from 'react';
import { useStore } from 'jotai';
import { Constants } from 'librechat-data-provider';
import type { TMessage } from 'librechat-data-provider';
import { siblingIdxFamily, siblingKey } from '~/components/Chat/Messages/Thread/state';
import { getBranchSiblingIndexesForTarget } from '~/utils';

/**
 * Lands a conversation on its newest message when it opens, even when that
 * message sits on a branch other than the newest child at each fork. Without
 * this, the sibling atoms start at 0 everywhere, so a reopened conversation
 * shows the newest child at every level, which may be a branch that ended
 * before the conversation's actual last turn.
 *
 * The path is written once per open into the same sibling atoms both thread
 * renderers read. A run resuming on open restores its own branch afterwards, so
 * it wins; later messages and manual sibling switches are never overridden.
 */
export default function useOpenAtLatestMessage(
  messages: TMessage[] | null | undefined,
  conversationId: string | null | undefined,
): void {
  const jotaiStore = useStore();
  const openedConversationRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (!conversationId || conversationId === Constants.NEW_CONVO || !messages?.length) {
      return;
    }
    if (openedConversationRef.current === conversationId) {
      return;
    }
    openedConversationRef.current = conversationId;

    /** The API returns messages in creation order, so the last row is the
     *  conversation's most recent turn regardless of which branch it is on. */
    const latestMessageId = messages[messages.length - 1]?.messageId;
    const branchIndexes = getBranchSiblingIndexesForTarget(
      messages,
      latestMessageId,
      conversationId,
    );
    for (const { parentMessageId, siblingIdx } of branchIndexes) {
      jotaiStore.set(siblingIdxFamily(siblingKey(parentMessageId)), siblingIdx);
    }
  }, [conversationId, messages, jotaiStore]);
}
