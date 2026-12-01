import { renderHook } from '@testing-library/react';
import { MedicationRequest } from 'fhir/r4';
import { act } from 'react';
import { useCancelOrderStore } from '../cancelOrderStore';

const mockMedicationRequest: MedicationRequest = {
  resourceType: 'MedicationRequest',
  id: 'med-req-1',
  status: 'active',
  intent: 'order',
  subject: { reference: 'Patient/patient-uuid-1' },
  medicationReference: {
    reference: 'Medication/med-1',
    display: 'Paracetamol 500mg',
  },
  encounter: { reference: 'Encounter/enc-uuid-1' },
};

describe('useCancelOrderStore', () => {
  beforeEach(() => {
    const { result } = renderHook(() => useCancelOrderStore());
    act(() => {
      result.current.reset();
    });
  });

  describe('Initial state', () => {
    it('should have stopDate set to today', () => {
      const { result } = renderHook(() => useCancelOrderStore());
      const today = new Date();
      expect(result.current.stopDate.toDateString()).toBe(today.toDateString());
    });

    it('should have stopReason as null', () => {
      const { result } = renderHook(() => useCancelOrderStore());
      expect(result.current.stopReason).toBeNull();
    });

    it('should have note as empty string', () => {
      const { result } = renderHook(() => useCancelOrderStore());
      expect(result.current.note).toBe('');
    });

    it('should have orderToCancel as null', () => {
      const { result } = renderHook(() => useCancelOrderStore());
      expect(result.current.orderToCancel).toBeNull();
    });

    it('should have empty errors object', () => {
      const { result } = renderHook(() => useCancelOrderStore());
      expect(result.current.errors).toEqual({});
    });

    it('should have default fieldConfig', () => {
      const { result } = renderHook(() => useCancelOrderStore());
      expect(result.current.fieldConfig).toEqual({
        stopDate: { isVisible: true, isMandatory: true },
        stopReason: { isVisible: true, isMandatory: true },
        note: { isVisible: true, isMandatory: false },
      });
    });
  });

  describe('setStopDate', () => {
    it('should update the stop date', () => {
      const { result } = renderHook(() => useCancelOrderStore());
      const newDate = new Date('2025-06-15');

      act(() => {
        result.current.setStopDate(newDate);
      });

      expect(result.current.stopDate).toBe(newDate);
    });

    it('should clear stopDate error when a value is set', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      // First trigger validation to produce errors
      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setStopDate(null as unknown as Date);
      });
      act(() => {
        result.current.validate();
      });

      expect(result.current.errors.stopDate).toBeDefined();

      act(() => {
        result.current.setStopDate(new Date());
      });

      expect(result.current.errors.stopDate).toBeUndefined();
    });
  });

  describe('setStopReason', () => {
    it('should update the stop reason', () => {
      const { result } = renderHook(() => useCancelOrderStore());
      const reason = { uuid: 'reason-uuid-1', display: 'Adverse reaction' };

      act(() => {
        result.current.setStopReason(reason);
      });

      expect(result.current.stopReason).toEqual(reason);
    });

    it('should clear stopReason error when a value is set', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
      });
      act(() => {
        result.current.validate();
      });

      expect(result.current.errors.stopReason).toBeDefined();

      act(() => {
        result.current.setStopReason({
          uuid: 'reason-uuid-2',
          display: 'Patient request',
        });
      });

      expect(result.current.errors.stopReason).toBeUndefined();
    });

    it('should not clear error when reason is null', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
      });
      act(() => {
        result.current.validate();
      });

      expect(result.current.errors.stopReason).toBeDefined();

      act(() => {
        result.current.setStopReason(null);
      });

      expect(result.current.errors.stopReason).toBeDefined();
    });
  });

  describe('setNote', () => {
    it('should update the note', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setNote('Patient developed a rash');
      });

      expect(result.current.note).toBe('Patient developed a rash');
    });

    it('should clear note error when a value is set', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      // Make note mandatory, set medication, then validate
      act(() => {
        result.current.setFieldConfig({
          note: { isMandatory: true },
        });
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setStopReason({
          uuid: 'reason-uuid-1',
          display: 'some reason',
        });
      });
      act(() => {
        result.current.validate();
      });

      expect(result.current.errors.note).toBeDefined();

      act(() => {
        result.current.setNote('Some note');
      });

      expect(result.current.errors.note).toBeUndefined();
    });
  });

  describe('setOrderToCancel', () => {
    it('should set the medication to stop', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
      });

      expect(result.current.orderToCancel).toBe(mockMedicationRequest);
    });

    it('should allow clearing the medication', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
      });
      act(() => {
        result.current.setOrderToCancel(null);
      });

      expect(result.current.orderToCancel).toBeNull();
    });
  });

  describe('setFieldConfig', () => {
    it('should merge with default config', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setFieldConfig({
          stopReason: { isMandatory: false },
        });
      });

      expect(result.current.fieldConfig).toEqual({
        stopDate: { isVisible: true, isMandatory: true },
        stopReason: { isVisible: true, isMandatory: false },
        note: { isVisible: true, isMandatory: false },
      });
    });

    it('should override visibility', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setFieldConfig({
          note: { isVisible: false, isMandatory: false },
        });
      });

      expect(result.current.fieldConfig.note).toEqual({
        isVisible: false,
        isMandatory: false,
      });
    });
  });

  describe('validate', () => {
    it('should return true when no medication is set (nothing to validate)', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      let isValid: boolean;
      act(() => {
        isValid = result.current.validate();
      });

      expect(isValid!).toBe(true);
    });

    it('should return true when all mandatory fields are filled', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setStopReason({
          uuid: 'reason-uuid-2',
          display: 'Patient request',
        });
        result.current.setStopDate(new Date());
      });

      let isValid: boolean;
      act(() => {
        isValid = result.current.validate();
      });

      expect(isValid!).toBe(true);
      expect(result.current.errors).toEqual({});
    });

    it('should return false and set errors when mandatory fields are missing', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setStopDate(null as unknown as Date);
      });

      let isValid: boolean;
      act(() => {
        isValid = result.current.validate();
      });

      expect(isValid!).toBe(false);
      expect(result.current.errors.stopDate).toBe('CANCEL_ORDER_DATE_REQUIRED');
      expect(result.current.errors.stopReason).toBe(
        'CANCEL_ORDER_REASON_REQUIRED',
      );
    });

    it('should not set error for note when note is not mandatory (default)', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setStopReason({
          uuid: 'reason-uuid-1',
          display: 'reason',
        });
        result.current.setStopDate(new Date());
      });

      let isValid: boolean;
      act(() => {
        isValid = result.current.validate();
      });

      expect(isValid!).toBe(true);
      expect(result.current.errors.note).toBeUndefined();
    });

    it('should set note error when note is mandatory and empty', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setFieldConfig({
          note: { isMandatory: true },
        });
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setStopReason({
          uuid: 'reason-uuid-1',
          display: 'reason',
        });
        result.current.setStopDate(new Date());
      });

      let isValid: boolean;
      act(() => {
        isValid = result.current.validate();
      });

      expect(isValid!).toBe(false);
      expect(result.current.errors.note).toBe('CANCEL_ORDER_NOTE_REQUIRED');
    });

    it('should respect isMandatory flags — non-mandatory stopReason does not produce error', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setFieldConfig({
          stopReason: { isMandatory: false },
        });
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setStopDate(new Date());
      });

      let isValid: boolean;
      act(() => {
        isValid = result.current.validate();
      });

      expect(isValid!).toBe(true);
      expect(result.current.errors.stopReason).toBeUndefined();
    });

    it('should not validate hidden fields even if mandatory', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setFieldConfig({
          stopReason: { isVisible: false, isMandatory: true },
        });
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setStopDate(new Date());
      });

      let isValid: boolean;
      act(() => {
        isValid = result.current.validate();
      });

      // isVisible is false, so even though isMandatory is true,
      // the code checks cfg.stopReason?.isVisible !== false
      expect(isValid!).toBe(true);
    });

    it('should use the date key and the generic reason key when inputControlKey is "stopMedications"', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setStopDate(null as unknown as Date);
      });

      let isValid: boolean;
      act(() => {
        isValid = result.current.validate();
      });

      expect(isValid!).toBe(false);
      expect(result.current.errors.stopDate).toBe('CANCEL_ORDER_DATE_REQUIRED');
      expect(result.current.errors.stopReason).toBe(
        'CANCEL_ORDER_REASON_REQUIRED',
      );
    });

    it('should use the same generic reason key when inputControlKey is "cancelVaccination"', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setInputControlKey('cancelVaccination');
      });

      let isValid: boolean;
      act(() => {
        isValid = result.current.validate();
      });

      expect(isValid!).toBe(false);
      expect(result.current.errors.stopReason).toBe(
        'CANCEL_ORDER_REASON_REQUIRED',
      );
    });

    it('should require a reason for a service request being cancelled', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel({
          resourceType: 'ServiceRequest',
          id: 'order-1',
          status: 'active',
          intent: 'order',
          subject: { reference: 'Patient/patient-uuid-1' },
        });
      });

      let isValid: boolean;
      act(() => {
        isValid = result.current.validate();
      });

      expect(isValid!).toBe(false);
      expect(result.current.errors.stopReason).toBe(
        'CANCEL_ORDER_REASON_REQUIRED',
      );
    });

    it('should accept a service request that has a reason', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel({
          resourceType: 'ServiceRequest',
          id: 'order-1',
          status: 'active',
          intent: 'order',
          subject: { reference: 'Patient/patient-uuid-1' },
        });
        result.current.setStopReason({ uuid: 'r-1', display: 'Duplicate' });
      });

      let isValid: boolean;
      act(() => {
        isValid = result.current.validate();
      });

      expect(isValid!).toBe(true);
    });

    it('should default to STOP_MEDICATION_*_REQUIRED error keys when inputControlKey is unset', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setStopDate(null as unknown as Date);
      });

      act(() => {
        result.current.validate();
      });

      expect(result.current.errors.stopDate).toBe('CANCEL_ORDER_DATE_REQUIRED');
    });
  });

  describe('hasData', () => {
    it('should return true when orderToCancel is set', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
      });

      expect(result.current.hasData()).toBe(true);
    });

    it('should return false when orderToCancel is null', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      expect(result.current.hasData()).toBe(false);
    });
  });

  describe('reset', () => {
    it('should clear all state back to defaults', () => {
      const { result } = renderHook(() => useCancelOrderStore());

      // Set everything
      act(() => {
        result.current.setOrderToCancel(mockMedicationRequest);
        result.current.setFullOrder({
          resourceType: 'ServiceRequest',
          id: 'order-1',
          status: 'active',
          intent: 'order',
          subject: { reference: 'Patient/p-1' },
        });
        result.current.setStopReason({
          uuid: 'reason-uuid-1',
          display: 'Adverse reaction',
        });
        result.current.setNote('Patient had rash');
        result.current.setFieldConfig({
          note: { isMandatory: true },
        });
        result.current.setInputControlKey('cancelVaccination');
      });

      act(() => {
        result.current.validate();
      });

      // Now reset
      act(() => {
        result.current.reset();
      });

      expect(result.current.orderToCancel).toBeNull();
      expect(result.current.fullOrder).toBeNull();
      expect(result.current.stopReason).toBeNull();
      expect(result.current.note).toBe('');
      expect(result.current.errors).toEqual({});
      expect(result.current.inputControlKey).toBe('stopMedications');
      expect(result.current.stopDate.toDateString()).toBe(
        new Date().toDateString(),
      );
      expect(result.current.fieldConfig).toEqual({
        stopDate: { isVisible: true, isMandatory: true },
        stopReason: { isVisible: true, isMandatory: true },
        note: { isVisible: true, isMandatory: false },
      });
    });
  });
});
