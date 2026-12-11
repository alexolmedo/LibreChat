import React, { memo } from 'react';
import { Button, TooltipAnchor } from '@librechat/client';
import { hoverButtonWrapperClasses } from '@librechat/chat/components';

export type HoverButtonProps = {
  id?: string;
  onClick: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  title: string;
  icon: React.ReactNode;
  isActive?: boolean;
  isLast?: boolean;
  dataTestId?: string;
  disabled?: boolean;
  /** The action removes content, so the primitive turns its hover ink destructive. */
  destructive?: boolean;
};

const HoverButton = memo(
  ({
    id,
    onClick,
    title,
    icon,
    isActive = false,
    isLast = false,
    dataTestId,
    disabled = false,
    destructive = false,
  }: HoverButtonProps) => {
    return (
      <span className={hoverButtonWrapperClasses({ isLast })}>
        <TooltipAnchor
          description={title}
          render={
            <Button
              variant={destructive ? 'message-hover-destructive' : 'message-hover'}
              id={id}
              data-testid={dataTestId}
              data-hover-active={isActive || undefined}
              aria-label={title}
              onClick={onClick}
              disabled={disabled}
            >
              {icon}
            </Button>
          }
        />
      </span>
    );
  },
);

HoverButton.displayName = 'HoverButton';

export default HoverButton;
