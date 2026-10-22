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

type HoverButtonStyleOptions = {
  isActive?: boolean;
  isLast?: boolean;
  className?: string;
  /** `HoverButton` wraps the control in `hoverButtonWrapperClasses`, which carries the
   *  fade; fading both multiplies their opacities. */
  wrapperReveals?: boolean;
};

/**
 * Shared appearance for the message hover actions.
 *
 * The actions fade in with the row on pointer devices. When a button opens a
 * surface (the editor, the fork popover, a submitted rating) it reports
 * `isActive`, and the whole toolbar stays opaque for as long as that surface is
 * open, so the pointer can leave the row without the actions vanishing out from
 * under whatever it opened.
 *
 * The marker is deliberately not the legacy `active` class: `HoverButtons`
 * pins that one to the edit button of every assistant message, which would
 * hold the entire toolbar open on every assistant row.
 */
export const hoverButtonClasses = ({
  isActive = false,
  isLast = false,
  className,
  wrapperReveals = false,
}: HoverButtonStyleOptions = {}): string =>
  cn(
    'hover-button size-auto rounded-lg p-1.5 text-text-secondary-alt',
    'hover:text-text-primary hover:bg-surface-hover',
    'group-hover:visible group-focus-visible:visible group-has-[:focus-visible:not(:is(input,textarea,[contenteditable]))]:visible group-[.final-completion]:visible',
    !isLast && !wrapperReveals && revealOnRowHoverClasses,
    'group-has-[.hover-button-active]:visible',
    !wrapperReveals && 'group-has-[.hover-button-active]:opacity-100',
    'focus-visible:ring-2 focus-visible:ring-text-primary focus-visible:outline-hidden',
    isActive && 'hover-button-active active text-text-primary bg-surface-hover',
    className,
  );

/**
 * The reveal wrapper a hover action renders inside.
 *
 * The fade sits on the wrapper rather than the button because a dimmed disabled
 * `Button` carries `disabled:opacity-50`, which outranks the row's
 * `no-touch:opacity-0` and would leave a disabled action — the trash while a turn
 * generates — visible on every row. Hiding the wrapper hides the control whatever
 * its disabled treatment, and the primitive keeps painting that treatment once
 * the row reveals it. The wrapper also stays open while any toolbar action owns a
 * surface, mirroring `hoverButtonClasses`.
 */
export const hoverButtonWrapperClasses = ({ isLast = false }: { isLast?: boolean } = {}): string =>
  cn(
    'inline-flex',
    !isLast && revealOnRowHoverClasses,
    'group-has-[.hover-button-active]:opacity-100',
  );
