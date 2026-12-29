import { createContext } from 'react';
import { InpatientConfigContextType } from './models';

export const InpatientConfigContext = createContext<
  InpatientConfigContextType | undefined
>(undefined);
