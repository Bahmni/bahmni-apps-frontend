import {
  PasswordInput as CarbonPasswordInput,
  PasswordInputProps as CarbonPasswordInputProps,
} from '@carbon/react';
import React from 'react';

export type PasswordInputProps = CarbonPasswordInputProps & {
  testId?: string;
  'data-testid'?: string;
};

export const PasswordInput: React.FC<PasswordInputProps> = ({
  testId,
  'data-testid': dataTestId,
  ...carbonProps
}) => {
  return (
    <CarbonPasswordInput {...carbonProps} data-testid={testId ?? dataTestId} />
  );
};
