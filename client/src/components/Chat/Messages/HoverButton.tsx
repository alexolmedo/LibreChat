import React, { memo } from 'react';
import { Button, TooltipAnchor } from '@librechat/client';
import { hoverButtonClasses, hoverButtonWrapperClasses } from '@librechat/chat/components';

export type HoverButtonProps = {
  id?: string;
  onClick: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  title: string;
  icon: React.ReactNode;
  isActive?: boolean;
  isLast?: boolean;
  className?: string;
  dataTestId?: string;
  disabled?: boolean;
};

const HoverButton = memo(
  ({
    id,
    onClick,
    title,
    icon,
    isActive = false,
    isLast = false,
    className = '',
    dataTestId,
    disabled = false,
  }: HoverButtonProps) => {
    const buttonStyle = hoverButtonClasses({ isActive, isLast, className, wrapperReveals: true });

    return (
      <span className={hoverButtonWrapperClasses({ isLast })}>
        <TooltipAnchor
          description={title}
          render={
            <Button
              variant="ghost"
              size="icon"
              id={id}
              data-testid={dataTestId}
              aria-label={title}
              className={buttonStyle}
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
