import { act, renderHook, waitFor } from '@testing-library/react';
import type { Patient } from 'fhir/r4';
import { DuplicateCheckFailedError } from '../../utils/duplicatesFoundError';
import {
  DuplicateReviewOutcome,
  useDuplicateReview,
} from '../useDuplicateReview';

const mockAddNotification = jest.fn();
const mockFindDuplicates = jest.fn();
const mockUseDuplicateCheck = jest.fn();

jest.mock('@bahmni/services', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@bahmni/widgets', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
}));
jest.mock('../useDuplicateCheck', () => ({
  useDuplicateCheck: () => mockUseDuplicateCheck(),
}));

const duplicate: Patient = { resourceType: 'Patient', id: 'duplicate-1' };
const payload: Patient = { resourceType: 'Patient', id: 'current' };

const renderReview = (savedIdentifiers?: Patient['identifier']) =>
  renderHook(() => useDuplicateReview({ savedIdentifiers }));

describe('useDuplicateReview', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseDuplicateCheck.mockReturnValue({
      isEnabled: true,
      featureURL: '/extn/duplicate-resolution',
      isTrustedOrigin: () => true,
      findDuplicates: mockFindDuplicates,
    });
    mockFindDuplicates.mockResolvedValue([]);
  });

  it('has no check and no review open when duplicate detection is disabled', () => {
    mockUseDuplicateCheck.mockReturnValue({
      isEnabled: false,
      featureURL: undefined,
      isTrustedOrigin: () => true,
      findDuplicates: mockFindDuplicates,
    });

    const { result } = renderReview();

    expect(result.current.checkDuplicates).toBeUndefined();
    expect(result.current.duplicateReviewData).toBeNull();
  });

  it('resolves no duplicates without opening the review when none are found', async () => {
    const { result } = renderReview();

    let blocking: Patient[] = [];
    await act(async () => {
      blocking = await result.current.checkDuplicates!(payload);
    });

    expect(mockFindDuplicates).toHaveBeenCalledWith(payload);
    expect(blocking).toEqual([]);
    expect(result.current.duplicateReviewData).toBeNull();
  });

  it('opens the review with the duplicates and the current patient with its saved identifiers', async () => {
    mockFindDuplicates.mockResolvedValue([duplicate]);
    const saved = [{ system: 'MRN', value: 'MRN-1' }];
    const { result } = renderReview(saved);

    act(() => {
      void result.current.checkDuplicates!({
        ...payload,
        identifier: [{ system: 'NEW', value: 'N-1' }],
      });
    });

    await waitFor(() => {
      expect(result.current.duplicateReviewData).toEqual({
        duplicatePatients: [duplicate],
        currentPatient: {
          ...payload,
          identifier: [...saved, { system: 'NEW', value: 'N-1' }],
        },
      });
    });
  });

  it('resolves no blocking duplicates and closes the review when the user saves anyway', async () => {
    mockFindDuplicates.mockResolvedValue([duplicate]);
    const { result } = renderReview();
    let check!: Promise<Patient[]>;
    act(() => {
      check = result.current.checkDuplicates!(payload);
    });
    await waitFor(() =>
      expect(result.current.duplicateReviewData).not.toBeNull(),
    );

    act(() =>
      result.current.finishDuplicateReview(DuplicateReviewOutcome.PROCEED),
    );

    await expect(check).resolves.toEqual([]);
    expect(result.current.duplicateReviewData).toBeNull();
  });

  it('keeps the duplicates blocking the save and closes the review when the save is stopped', async () => {
    mockFindDuplicates.mockResolvedValue([duplicate]);
    const { result } = renderReview();
    let check!: Promise<Patient[]>;
    act(() => {
      check = result.current.checkDuplicates!(payload);
    });
    await waitFor(() =>
      expect(result.current.duplicateReviewData).not.toBeNull(),
    );

    act(() =>
      result.current.finishDuplicateReview(DuplicateReviewOutcome.HOLD),
    );

    await expect(check).resolves.toEqual([duplicate]);
    expect(result.current.duplicateReviewData).toBeNull();
  });

  it('stops the waiting save when the page goes away', async () => {
    mockFindDuplicates.mockResolvedValue([duplicate]);
    const { result, unmount } = renderReview();
    let check!: Promise<Patient[]>;
    act(() => {
      check = result.current.checkDuplicates!(payload);
    });
    await waitFor(() =>
      expect(result.current.duplicateReviewData).not.toBeNull(),
    );

    unmount();

    await expect(check).resolves.toEqual([duplicate]);
  });

  it('shows an error and rejects without opening the review when the lookup fails', async () => {
    mockFindDuplicates.mockRejectedValue(new Error('network'));
    const { result } = renderReview();

    await expect(
      result.current.checkDuplicates!(payload),
    ).rejects.toBeInstanceOf(DuplicateCheckFailedError);

    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'error',
      title: 'ERROR_CHECKING_DUPLICATES',
      message: 'ERROR_CHECKING_DUPLICATES_MESSAGE',
    });
    expect(result.current.duplicateReviewData).toBeNull();
  });
});
