import { useEffect, useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import * as Ariakit from '@ariakit/react';
import { atom, useAtomValue } from 'jotai';
import { Constants } from 'librechat-data-provider';
import {
  activeUsageResponseIdFamily,
  pendingUsageFamily,
  submissionStartFamily,
} from '@librechat/chat/react';
import {
  Flyout,
  ContextUsage as Usage,
  ContextUsagePopover as UsagePopover,
} from '@librechat/chat/components';
import {
  readPersistedTiming,
  readPersistedUsage,
  pendingToBranchUsage,
  tokensPerSecond,
  stickyUsage,
  registry,
} from '@librechat/chat';
import type { MessageUsageProps } from '@librechat/chat/react';
import type { CurrencyConfig } from '~/utils';
import { useGetStartupConfig } from '~/data-provider';
import { useLocalize } from '~/hooks';

/** Only the open card subscribes to live usage; historical message rows stay idle. */
function TurnDetails({
  message,
  conversationId,
  index,
  showCost,
  currency,
}: MessageUsageProps & { conversationId: string; showCost: boolean; currency?: CurrencyConfig }) {
  const localize = useLocalize();
  const activeResponseId = useAtomValue(activeUsageResponseIdFamily(conversationId));
  const pending = useAtomValue(pendingUsageFamily(conversationId));
  const inProgress = activeResponseId === message.messageId;
  const start = useAtomValue(submissionStartFamily(index ?? -1));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!inProgress || start == null) {
      return;
    }
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [inProgress, start]);

  let usage =
    readPersistedUsage(message) ??
    registry.get(conversationId)?.get(message.messageId)?.usage ??
    stickyUsage(conversationId, message.messageId);
  if (inProgress) {
    usage = pending.eventCount > 0 ? pendingToBranchUsage(pending) : undefined;
  }
  let durationMs: number | null;
  if (inProgress) {
    durationMs = start != null ? Math.max(0, now - start) : null;
  } else {
    durationMs = readPersistedTiming(message);
  }
  const tps = usage != null ? tokensPerSecond(usage.output, durationMs) : null;

  return (
    <Usage
      disclosure={false}
      title={localize(inProgress ? 'com_ui_context_current_turn' : 'com_ui_context_turn_usage')}
      usage={usage}
      unavailable={localize(
        inProgress ? 'com_ui_context_waiting_usage' : 'com_ui_context_unavailable_usage',
      )}
      cost={showCost && usage?.costKnown ? usage.cost : undefined}
      costLabel={localize('com_ui_context_cost')}
      currency={currency}
      tokensPerSecond={tps}
      testId="message-turn-usage"
    />
  );
}

export default function Turn({
  message,
  conversationId,
  index,
  isLast,
  children,
}: MessageUsageProps) {
  const localize = useLocalize();
  const menu = Ariakit.useMenuContext();
  const { data: config } = useGetStartupConfig();
  const conversationKey = conversationId ?? message.conversationId ?? Constants.NEW_CONVO;
  const messageId = message.messageId;
  const hasPersistedUsage = readPersistedUsage(message) != null;
  /** Historical rows observe turn ownership, not every live usage event. */
  const availableAtom = useMemo(
    () =>
      atom((get) => {
        if (get(activeUsageResponseIdFamily(conversationKey)) === messageId) {
          return get(pendingUsageFamily(conversationKey)).eventCount > 0;
        }
        return (
          hasPersistedUsage ||
          registry.get(conversationKey)?.get(messageId)?.usage != null ||
          stickyUsage(conversationKey, messageId) != null
        );
      }),
    [conversationKey, messageId, hasPersistedUsage],
  );
  const hasUsage = useAtomValue(availableAtom);
  if (
    config == null ||
    config.interface?.contextUsage === false ||
    message.isCreatedByUser ||
    !hasUsage
  ) {
    return null;
  }
  if (children != null) return <>{children}</>;
  const label = localize('com_ui_context_turn_usage');
  const icon = <Info className="size-4.75" aria-hidden="true" />;
  const details = (
    <TurnDetails
      message={message}
      conversationId={conversationKey}
      index={index}
      showCost={config.interface?.contextCost === true}
      currency={config.interface?.currency}
    />
  );

  if (menu != null) {
    return (
      <Flyout
        label={label}
        icon={icon}
        testId="message-usage-button"
        className="w-max max-w-[min(18rem,92vw)] min-w-56"
      >
        <div className="p-2">{details}</div>
      </Flyout>
    );
  }

  return (
    <UsagePopover
      resetKey={`${conversationKey}:${message.messageId}`}
      label={label}
      cardLabel={label}
      triggerVariant={isLast ? 'message-hover' : 'message-hover-reveal'}
      testId="message-usage-button"
      trigger={() => icon}
    >
      <div className="w-72 max-w-full">{details}</div>
    </UsagePopover>
  );
}
