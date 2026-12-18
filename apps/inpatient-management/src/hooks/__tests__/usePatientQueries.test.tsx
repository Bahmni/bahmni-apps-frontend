import { getFormattedPatientById } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { getBedByPatient } from '../../services/bed';
import { usePatientBed } from '../usePatientBed';
import { usePatientDemographics } from '../usePatientDemographics';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest.fn(),
}));
jest.mock('../../services/bed', () => ({ getBedByPatient: jest.fn() }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

afterEach(() => {
  (getBedByPatient as jest.Mock).mockReset();
  (getFormattedPatientById as jest.Mock).mockReset();
});

describe('patient queries', () => {
  it('FR-DATA-033: nothing is fetched until the patient uuid is known', () => {
    const bed = renderHook(() => usePatientBed(undefined), { wrapper });
    const demographics = renderHook(() => usePatientDemographics(undefined), {
      wrapper,
    });

    expect(bed.result.current.fetchStatus).toBe('idle');
    expect(demographics.result.current.fetchStatus).toBe('idle');
    expect(getBedByPatient).not.toHaveBeenCalled();
    expect(getFormattedPatientById).not.toHaveBeenCalled();
  });

  it('FR-DATA-036: the demographics come from the shared patient service once the uuid is known', async () => {
    (getFormattedPatientById as jest.Mock).mockResolvedValue({
      fullName: 'Test Patient',
      identifier: 'ID-1',
    });

    const { result } = renderHook(() => usePatientDemographics('p1'), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getFormattedPatientById).toHaveBeenCalledWith('p1');
    expect(result.current.data).toEqual({
      fullName: 'Test Patient',
      identifier: 'ID-1',
    });
  });
});
