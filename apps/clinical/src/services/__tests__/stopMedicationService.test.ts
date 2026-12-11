import { createBundleEntry, MedicationStatus } from '@bahmni/services';
import { useCancelOrderStore } from '../../stores/cancelOrderStore';
import { createStopMedicationEntry } from '../stopMedicationService';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  createBundleEntry: jest.fn((fullUrl, resource, method) => ({
    fullUrl,
    resource,
    request: { method, url: resource.resourceType },
  })),
}));

const baseCtx = {
  encounterReference: 'enc-uuid-1',
  encounterSubject: { reference: 'Patient/patient-1' },
  practitionerUUID: 'practitioner-uuid',
  consultationDate: new Date('2025-06-10'),
};

describe('stopMedicationService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createStopMedicationEntry', () => {
    beforeEach(() => {
      useCancelOrderStore.getState().reset();
    });

    function setUpMedicationToStop(overrides: Record<string, unknown> = {}) {
      const store = useCancelOrderStore.getState();
      store.setOrderToCancel({
        resourceType: 'MedicationRequest',
        id: 'med-req-1',
        status: 'active',
        intent: 'order',
        subject: { reference: 'Patient/patient-1' },
        ...overrides,
      });
      store.setStopReason({
        uuid: 'reason-uuid-1',
        display: 'Refused To Take',
      });
      store.setStopDate(new Date(2025, 5, 10));
    }

    it('should build a stopped MedicationRequest bundle entry with encounter reference', () => {
      setUpMedicationToStop();

      const entries = createStopMedicationEntry(baseCtx);

      const resource = (createBundleEntry as jest.Mock).mock.calls[0][1];
      expect(entries).toHaveLength(1);
      expect(resource.status).toBe(MedicationStatus.Stopped);
      expect(resource.priorPrescription).toEqual({
        reference: 'MedicationRequest/med-req-1',
      });
      expect(resource.encounter).toEqual({ reference: 'enc-uuid-1' });
      expect(resource.statusReason).toEqual({
        coding: [{ code: 'reason-uuid-1', display: 'Refused To Take' }],
        text: 'Refused To Take',
      });
    });

    it('should build a cancelled MedicationRequest bundle entry when inputControlKey is cancelVaccination', () => {
      setUpMedicationToStop();
      useCancelOrderStore.getState().setInputControlKey('cancelVaccination');

      createStopMedicationEntry(baseCtx);

      const resource = (createBundleEntry as jest.Mock).mock.calls[0][1];
      expect(resource.status).toBe(MedicationStatus.Cancelled);
    });

    it('should include dateStopped extension with formatted date', () => {
      setUpMedicationToStop();

      createStopMedicationEntry(baseCtx);

      const resource = (createBundleEntry as jest.Mock).mock.calls[0][1];
      expect(resource.extension[0].valueDateTime).toBe('2025-06-10');
    });

    it('should include cancellation note with note-category extension when note provided', () => {
      setUpMedicationToStop();
      useCancelOrderStore.getState().setNote('Patient refused');

      createStopMedicationEntry(baseCtx);

      const resource = (createBundleEntry as jest.Mock).mock.calls[0][1];
      expect(resource.note[0].text).toBe('Patient refused');
      expect(resource.note[0].extension[0].valueCode).toBe('cancellation-note');
    });

    it('should omit note field when note is not provided', () => {
      setUpMedicationToStop();

      createStopMedicationEntry(baseCtx);

      const resource = (createBundleEntry as jest.Mock).mock.calls[0][1];
      expect(resource.note).toBeUndefined();
    });

    it('should call createBundleEntry with POST method', () => {
      setUpMedicationToStop();

      createStopMedicationEntry(baseCtx);

      expect(createBundleEntry).toHaveBeenCalledWith(
        'urn:uuid:stop-med-req-1',
        expect.any(Object),
        'POST',
      );
    });

    it('should return an empty array when orderToCancel is null', () => {
      const entries = createStopMedicationEntry(baseCtx);

      expect(entries).toEqual([]);
      expect(createBundleEntry).not.toHaveBeenCalled();
    });

    it('should return an empty array when orderToCancel has no id', () => {
      const store = useCancelOrderStore.getState();
      store.setOrderToCancel({
        resourceType: 'MedicationRequest',
        status: 'active',
        intent: 'order',
        subject: { reference: 'Patient/patient-1' },
      });
      store.setStopReason({ uuid: 'reason-uuid-1', display: 'reason' });

      expect(createStopMedicationEntry(baseCtx)).toEqual([]);
    });

    it('should return an empty array when stopReason is null', () => {
      useCancelOrderStore.getState().setOrderToCancel({
        resourceType: 'MedicationRequest',
        id: 'med-req-1',
        status: 'active',
        intent: 'order',
        subject: { reference: 'Patient/patient-1' },
      });

      expect(createStopMedicationEntry(baseCtx)).toEqual([]);
    });

    it('should return an empty array when subject reference is missing', () => {
      const store = useCancelOrderStore.getState();
      store.setOrderToCancel({
        resourceType: 'MedicationRequest',
        id: 'med-req-1',
        status: 'active',
        intent: 'order',
        subject: {},
      });
      store.setStopReason({ uuid: 'reason-uuid-1', display: 'reason' });

      expect(createStopMedicationEntry(baseCtx)).toEqual([]);
    });
  });
});
