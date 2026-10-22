import { cn, revealOnRowHoverClasses } from '@librechat/client';

/** The shared reveal recipe; its reasoning is documented where it is defined. */
export { revealOnRowHoverClasses };

/**
 * The message footer, holding the height of its action row.
 *
 * While an answer streams, every action is withheld and a lone sibling counter
 * renders nothing, so the row measures zero and then springs to the height of the
 * buttons the moment the answer lands. Holding that height from the start is what
 * keeps the transcript from stepping upward under the reader as a response
 * completes. The value is the height of a hover button, `p-1.5` either side of a
 * 19px icon.
 */
export const messageFooterClasses = 'min-h-[1.9375rem] text-xs';

/**
 * The reveal wrapper a hover action renders inside.
 *
 * The fade sits on the wrapper rather than the button because a dimmed disabled
 * `Button` carries `disabled:opacity-50`, which outranks the row's
 * `no-touch:opacity-0` and would leave a disabled action — the trash while a turn
 * generates — visible on every row. Hiding the wrapper hides the control whatever
 * its disabled treatment, and the primitive keeps painting that treatment once
 * the row reveals it. The wrapper also stays open while any toolbar action owns a
 * surface, keying off the `data-hover-active` marker the `message-hover` Button
 * variants carry.
 */
export const hoverButtonWrapperClasses = ({ isLast = false }: { isLast?: boolean } = {}): string =>
  cn('inline-flex', !isLast && revealOnRowHoverClasses, 'grouped-hover-active:opacity-100');
