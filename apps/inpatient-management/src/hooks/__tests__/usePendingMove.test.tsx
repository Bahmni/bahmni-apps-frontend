import { act, renderHook } from '@testing-library/react';
import type { PendingMove } from '../../domain/transferTypes';
import { usePendingMove } from '../usePendingMove';

const pending: PendingMove = {
  patientUuid: 'p1',
  encounterUuid: 'e1',
  toBedId: 8,
  toBedNumber: 'G4',
  toWardUuid: 'w1',
  fromBedId: 6,
  fromBedNumber: 'G2',
  fromWardUuid: 'w1',
};

describe('usePendingMove', () => {
  it('BM-XFER-29, FR-XFER-018: keeps the pending move for its patient, clears it on dismiss and when the patient changes, and never persists it', () => {
    const { result, rerender, unmount } = renderHook(
      ({ patientUuid }) => usePendingMove(patientUuid),
      { initialProps: { patientUuid: 'p1' } },
    );

    act(() => result.current.setPendingMove(pending));
    expect(result.current.pendingMove).toEqual(pending);

    act(() => result.current.setPendingMove(null));
    expect(result.current.pendingMove).toBeNull();

    act(() => result.current.setPendingMove(pending));
    rerender({ patientUuid: 'p2' });
    expect(result.current.pendingMove).toBeNull();

    act(() => result.current.setPendingMove(pending));
    unmount();
    // A fresh mount of the same patient starts empty: the state is never persisted (a reload loses it).
    const again = renderHook(() => usePendingMove('p1'));
    expect(again.result.current.pendingMove).toBeNull();
  });
});
