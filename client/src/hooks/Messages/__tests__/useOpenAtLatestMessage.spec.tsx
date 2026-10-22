import React from 'react';
import { render } from '@testing-library/react';
import { Provider as JotaiProvider, createStore } from 'jotai';
import type { TMessage } from 'librechat-data-provider';
import { siblingIdxFamily, siblingKey } from '~/components/Chat/Messages/Thread/state';
import useOpenAtLatestMessage from '../useOpenAtLatestMessage';

const conversationId = 'convo-1';

function message(messageId: string, parentMessageId: string | null): TMessage {
  return {
    messageId,
    parentMessageId,
    conversationId,
    text: messageId,
    isCreatedByUser: false,
  } as TMessage;
}

type HarnessProps = {
  messages: TMessage[];
  conversationId?: string;
};

function Harness({ messages, conversationId: id = conversationId }: HarnessProps) {
  useOpenAtLatestMessage(messages, id);
  return null;
}

function renderHarness(props: HarnessProps, store = createStore()) {
  const view = (next: HarnessProps) => (
    <JotaiProvider store={store}>
      <Harness {...next} />
    </JotaiProvider>
  );
  const result = render(view(props));
  return { store, rerender: (next: HarnessProps) => result.rerender(view(next)) };
}

const root = message('root', null);
const olderSibling = message('assistant-older', root.messageId);
const newerSibling = message('assistant-newer', root.messageId);
const followUp = message('follow-up', olderSibling.messageId);
const latestOnOlderBranch = message('latest-older', followUp.messageId);
const olderBranchMessages = [root, olderSibling, newerSibling, followUp, latestOnOlderBranch];

const rootSiblingIdx = (store: ReturnType<typeof createStore>) =>
  store.get(siblingIdxFamily(siblingKey(root.messageId)));

describe('useOpenAtLatestMessage', () => {
  it('selects the branch holding the newest message, not the newest sibling path', () => {
    const { store } = renderHarness({ messages: olderBranchMessages });

    // Root's children are [assistant-older, assistant-newer]; index 1 selects the older one.
    expect(rootSiblingIdx(store)).toBe(1);
  });

  it('leaves the newest path selected when the newest message is on it', () => {
    const newestBranchLatest = message('latest-newer', newerSibling.messageId);
    const store = createStore();
    store.set(siblingIdxFamily(siblingKey(root.messageId)), 1);

    renderHarness({ messages: [root, olderSibling, newerSibling, newestBranchLatest] }, store);

    expect(rootSiblingIdx(store)).toBe(0);
  });

  it('selects the root branch when the newest message sits under an older root', () => {
    const rootA = message('root-a', null);
    const rootB = message('root-b', null);
    const childOfA = message('child-a', rootA.messageId);

    const { store } = renderHarness({ messages: [rootA, rootB, childOfA] });

    expect(store.get(siblingIdxFamily(siblingKey(conversationId)))).toBe(1);
  });

  it('does not override a sibling selection made after the conversation opened', () => {
    const { store, rerender } = renderHarness({ messages: olderBranchMessages });
    const atom = siblingIdxFamily(siblingKey(root.messageId));
    expect(store.get(atom)).toBe(1);

    store.set(atom, 0);
    rerender({
      messages: [...olderBranchMessages, message('newest-older', followUp.messageId)],
    });

    expect(store.get(atom)).toBe(0);
  });
});
