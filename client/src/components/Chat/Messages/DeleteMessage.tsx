import { useState, memo } from 'react';
import { Trash2 } from 'lucide-react';
import { OGDialog, OGDialogTemplate, useToastContext } from '@librechat/client';
import type { TMessage } from 'librechat-data-provider';
import { useDeleteMessageSubtreeMutation } from '~/data-provider';
import HoverButton from './HoverButton';
import { useLocalize } from '~/hooks';

type DeleteMessageProps = {
  message: TMessage;
  conversationId: string;
  /** Withheld while a turn is generating or the row is not acknowledged yet. */
  disabled?: boolean;
  /** A model response rather than a user message; changes only the copy. */
  isResponse?: boolean;
  isLast?: boolean;
};

/**
 * Deletes a user message and every branch descending from it. The confirmation
 * names the cascade because the action cannot be undone and may remove more
 * than the one row under the pointer.
 */
function DeleteMessage({
  message,
  conversationId,
  disabled = false,
  isResponse = false,
  isLast = false,
}: DeleteMessageProps) {
  const localize = useLocalize();
  const { showToast } = useToastContext();
  const [open, setOpen] = useState(false);

  const deleteMessageSubtree = useDeleteMessageSubtreeMutation({
    onSuccess: () => setOpen(false),
    onError: () => {
      showToast({ status: 'error', message: localize('com_ui_message_delete_error') });
    },
  });

  const label = localize(isResponse ? 'com_ui_delete_response' : 'com_ui_delete_branch');
  const confirmText = localize(
    isResponse ? 'com_ui_delete_response_confirm' : 'com_ui_delete_branch_confirm',
  );
  const triggerDisabled = disabled || deleteMessageSubtree.isLoading;

  const handleDelete = () => {
    deleteMessageSubtree.mutate({ conversationId, messageId: message.messageId });
  };

  return (
    <>
      <HoverButton
        onClick={() => setOpen(true)}
        title={label}
        icon={<Trash2 size={19} aria-hidden="true" />}
        isActive={open}
        isLast={isLast}
        className="hover:text-text-destructive"
        dataTestId={isLast ? 'delete-message-button' : undefined}
        disabled={triggerDisabled}
      />
      <OGDialog open={open} onOpenChange={setOpen}>
        <OGDialogTemplate
          showCloseButton={false}
          title={label}
          className="max-w-[28.125rem]"
          main={<p className="text-text-primary text-left text-sm">{confirmText}</p>}
          selection={{
            selectHandler: handleDelete,
            selectClasses:
              'bg-surface-destructive hover:bg-surface-destructive-hover transition-colors duration-200 text-text-on-status',
            selectText: localize('com_ui_delete'),
            isLoading: deleteMessageSubtree.isLoading,
          }}
        />
      </OGDialog>
    </>
  );
}

export default memo(DeleteMessage);
