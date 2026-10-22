import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import type { TMessage } from 'librechat-data-provider';
import DeleteMessage from '../DeleteMessage';

const mockMutate = jest.fn();

jest.mock('~/data-provider', () => ({
  useDeleteMessageSubtreeMutation: () => ({ mutate: mockMutate, isLoading: false }),
}));
jest.mock('~/hooks', () => ({ useLocalize: () => (key: string) => key }));

const message = {
  messageId: 'user-1',
  conversationId: 'convo-1',
  parentMessageId: null,
  isCreatedByUser: true,
  text: 'Delete me',
} as TMessage;

describe('DeleteMessage', () => {
  beforeEach(() => {
    mockMutate.mockClear();
  });

  it('asks for confirmation before deleting', async () => {
    render(<DeleteMessage message={message} conversationId="convo-1" isLast />);

    fireEvent.click(screen.getByRole('button', { name: 'com_ui_delete_branch' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('com_ui_delete_branch_confirm')).toBeInTheDocument();
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('deletes the conversation message subtree once confirmed', async () => {
    render(<DeleteMessage message={message} conversationId="convo-1" isLast />);

    fireEvent.click(screen.getByRole('button', { name: 'com_ui_delete_branch' }));
    fireEvent.click(await screen.findByRole('button', { name: 'com_ui_delete' }));

    expect(mockMutate).toHaveBeenCalledWith({
      conversationId: 'convo-1',
      messageId: 'user-1',
    });
  });

  it('disables the trigger while a turn is generating', () => {
    render(<DeleteMessage message={message} conversationId="convo-1" disabled />);

    expect(screen.getByRole('button', { name: 'com_ui_delete_branch' })).toBeDisabled();
  });

  /** The trigger's own `disabled:opacity-50` outranks a hidden-until-hover
   *  opacity on the button, so the wrapper carries the fade. */
  it('keeps the disabled trigger hidden with the row fade', () => {
    render(<DeleteMessage message={message} conversationId="convo-1" disabled />);

    const trigger = screen.getByRole('button', { name: 'com_ui_delete_branch' });

    expect(trigger).toBeDisabled();
    expect(trigger.closest('span.inline-flex')).toHaveClass('no-touch:opacity-0');
  });

  it('uses response copy for a sibling response', async () => {
    const response = {
      ...message,
      messageId: 'assistant-1',
      isCreatedByUser: false,
    } as TMessage;

    render(<DeleteMessage message={response} conversationId="convo-1" isResponse isLast />);

    fireEvent.click(screen.getByRole('button', { name: 'com_ui_delete_response' }));

    expect(await screen.findByText('com_ui_delete_response_confirm')).toBeInTheDocument();
  });
});
