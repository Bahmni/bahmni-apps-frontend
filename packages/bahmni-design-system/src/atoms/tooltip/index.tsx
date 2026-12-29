import {
  Tooltip as CarbonTooltip,
  TooltipProps as CarbonTooltipProps,
} from '@carbon/react';
import React from 'react';

export type TooltipProps = CarbonTooltipProps & {
  testId?: string;
};

/**
 * A hover and keyboard-focus tooltip around one trigger. Pass the text as `description` (exposed through
 * `aria-describedby`, so the trigger keeps its own accessible name); `label` would replace the name instead.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  testId,
  children,
  ...carbonProps
}) => {
  return (
    <CarbonTooltip {...carbonProps} data-testid={testId}>
      {children}
    </CarbonTooltip>
  );
};
