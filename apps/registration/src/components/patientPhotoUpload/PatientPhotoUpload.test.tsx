import { useCamera } from '@bahmni/services';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import imageCompression from 'browser-image-compression';
import {
  CARBON_MODAL_CLOSE_SELECTOR,
  CARBON_TOOLTIP_SELECTOR,
} from '../../constants/app';
import { PatientPhotoUpload } from './PatientPhotoUpload';

jest.mock('browser-image-compression', () => {
  const fn: jest.Mock & { getDataUrlFromFile?: jest.Mock } = jest.fn();
  fn.getDataUrlFromFile = jest.fn();
  return { __esModule: true, default: fn };
});

jest.mock('@bahmni/services', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
  useCamera: jest.fn(),
}));

const mockUseCamera = useCamera as jest.MockedFunction<typeof useCamera>;
const mockCompress = imageCompression as unknown as jest.Mock;
const mockGetDataUrl = (
  imageCompression as unknown as { getDataUrlFromFile: jest.Mock }
).getDataUrlFromFile;

describe('PatientPhotoUpload', () => {
  const mockOnPhotoConfirm = jest.fn();
  const mockStart = jest.fn();
  const mockStop = jest.fn();
  const mockCapture = jest.fn();
  const mockVideoRef = { current: document.createElement('video') };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseCamera.mockReturnValue({
      videoRef: mockVideoRef,
      start: mockStart,
      stop: mockStop,
      capture: mockCapture,
    });
    URL.createObjectURL = jest.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = jest.fn();
    global.alert = jest.fn();
    global.fetch = jest.fn(() =>
      Promise.resolve({
        blob: () => Promise.resolve(new Blob(['x'], { type: 'image/jpeg' })),
      }),
    ) as unknown as typeof fetch;
    mockCompress.mockResolvedValue(
      new File(['c'], 'photo.jpg', { type: 'image/jpeg' }),
    );
    mockGetDataUrl.mockResolvedValue('data:image/jpeg;base64,mockcompressed');

    HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
      drawImage: jest.fn(),
      canvas: {
        toDataURL: jest.fn(() => 'data:image/jpeg;base64,mockdata'),
      },
    })) as any;

    HTMLCanvasElement.prototype.toDataURL = jest.fn(
      () => 'data:image/jpeg;base64,mockdata',
    );

    global.Image = class {
      onload: (() => void) | null = null;
      src = '';
      naturalWidth = 100;
      naturalHeight = 100;
      width = 100;
      height = 100;

      constructor() {
        setTimeout(() => {
          if (this.onload) {
            this.onload();
          }
        }, 0);
      }
    } as any;
  });

  describe('Close button tooltip', () => {
    const openModal = async (buttonName: RegExp) => {
      const user = userEvent.setup();
      const { unmount } = render(
        <PatientPhotoUpload onPhotoConfirm={mockOnPhotoConfirm} />,
      );
      await user.click(screen.getByRole('button', { name: buttonName }));
      await waitFor(() =>
        expect(
          document.querySelector(CARBON_MODAL_CLOSE_SELECTOR),
        ).toBeInTheDocument(),
      );
      const closeButton = document.querySelector(
        CARBON_MODAL_CLOSE_SELECTOR,
      ) as HTMLElement;
      const tooltipRoot = closeButton.closest(
        CARBON_TOOLTIP_SELECTOR,
      ) as HTMLElement;
      return { closeButton, tooltipRoot, unmount };
    };
    const openUploadModal = () => openModal(/CREATE_PATIENT_UPLOAD_PHOTO$/);
    const openCaptureModal = () => openModal(/CREATE_PATIENT_CAPTURE_PHOTO/);

    it.each([
      ['upload', openUploadModal],
      ['capture', openCaptureModal],
    ])(
      'should have the close button focused when the %s modal opens (this is what opens the tooltip)',
      async (_mode, open) => {
        const { closeButton } = await open();

        await waitFor(() => expect(document.activeElement).toBe(closeButton));
      },
    );

    // jsdom cannot reproduce Carbon's tooltip closing on mouseleave, so these
    // tests assert the re-focus that makes Carbon reopen it, not tooltip visibility.
    it('should re-focus the focused close button when the mouse leaves the tooltip wrapper', async () => {
      const { closeButton, tooltipRoot } = await openUploadModal();
      closeButton.focus();
      const focusSpy = jest.spyOn(closeButton, 'focus');
      const blurSpy = jest.spyOn(closeButton, 'blur');

      fireEvent.mouseLeave(tooltipRoot);

      await waitFor(() => expect(focusSpy).toHaveBeenCalledTimes(1));
      expect(blurSpy).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(closeButton);
    });

    it('should re-focus the close button when the mouse leaves the tooltip wrapper in capture mode', async () => {
      const { closeButton, tooltipRoot } = await openCaptureModal();
      closeButton.focus();
      const focusSpy = jest.spyOn(closeButton, 'focus');

      fireEvent.mouseLeave(tooltipRoot);

      await waitFor(() => expect(focusSpy).toHaveBeenCalledTimes(1));
    });

    it('should not steal focus on mouse leave when the close button is not focused', async () => {
      const { closeButton, tooltipRoot } = await openUploadModal();
      act(() => (document.activeElement as HTMLElement)?.blur());
      const focusSpy = jest.spyOn(closeButton, 'focus');

      jest.useFakeTimers();
      try {
        fireEvent.mouseLeave(tooltipRoot);
        act(() => {
          jest.runAllTimers();
        });
      } finally {
        jest.useRealTimers();
      }

      expect(focusSpy).not.toHaveBeenCalled();
    });

    it('should not re-focus after unmount while a re-focus is pending', async () => {
      const { closeButton, tooltipRoot, unmount } = await openUploadModal();
      closeButton.focus();
      const focusSpy = jest.spyOn(closeButton, 'focus');

      jest.useFakeTimers();
      try {
        fireEvent.mouseLeave(tooltipRoot);
        // our pending re-focus timer (and Carbon's delayed close) exist now
        expect(jest.getTimerCount()).toBeGreaterThan(0);
        unmount();
        // the effect cleanup must clear our timer; unmount alone removes the
        // button, so the focus assertion below cannot prove that by itself
        expect(jest.getTimerCount()).toBe(0);
        act(() => {
          jest.runAllTimers();
        });
      } finally {
        jest.useRealTimers();
      }

      expect(focusSpy).not.toHaveBeenCalled();
    });

    it('should stop re-focusing after the modal closes and resume after it reopens', async () => {
      const user = userEvent.setup();
      const { closeButton, tooltipRoot } = await openUploadModal();

      await user.click(closeButton);
      // Carbon keeps the same close button mounted while closed
      act(() => closeButton.focus());
      const focusSpy = jest.spyOn(closeButton, 'focus');
      jest.useFakeTimers();
      try {
        fireEvent.mouseLeave(tooltipRoot);
        act(() => {
          jest.runAllTimers();
        });
      } finally {
        jest.useRealTimers();
      }
      expect(focusSpy).not.toHaveBeenCalled();

      await user.click(
        screen.getByRole('button', { name: /CREATE_PATIENT_UPLOAD_PHOTO$/ }),
      );
      act(() => closeButton.focus());
      focusSpy.mockClear();
      fireEvent.mouseLeave(tooltipRoot);

      await waitFor(() => expect(focusSpy).toHaveBeenCalledTimes(1));
    });
  });

  describe('Initial render and button states', () => {
    it('should render upload and capture buttons when no photo is confirmed', () => {
      render(<PatientPhotoUpload onPhotoConfirm={mockOnPhotoConfirm} />);

      expect(
        screen.getByRole('button', { name: /CREATE_PATIENT_UPLOAD_PHOTO$/ }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /CREATE_PATIENT_CAPTURE_PHOTO/ }),
      ).toBeInTheDocument();
    });

    it('should render confirmed photo with remove button after photo is confirmed', async () => {
      const user = userEvent.setup();
      render(<PatientPhotoUpload onPhotoConfirm={mockOnPhotoConfirm} />);

      const uploadBtn = screen.getByRole('button', {
        name: /CREATE_PATIENT_UPLOAD_PHOTO$/,
      });
      await user.click(uploadBtn);

      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      Object.defineProperty(file, 'size', { value: 1024 });

      const input = screen.getByLabelText(
        /CREATE_PATIENT_UPLOAD_PHOTO_CHOOSE_FILE/,
      );
      await user.upload(input, file);

      const confirmBtn = screen.getByRole('button', {
        name: /CREATE_PATIENT_UPLOAD_PHOTO_CONFIRM/,
      });
      await user.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByAltText('Patient')).toBeInTheDocument();
        expect(
          screen.getByRole('button', {
            name: 'CREATE_PATIENT_UPLOAD_PHOTO_REMOVE',
          }),
        ).toBeInTheDocument();
      });
    });
  });

  describe('Upload modal functionality', () => {
    it('should open upload modal and handle file upload with validation', async () => {
      const user = userEvent.setup();
      render(<PatientPhotoUpload onPhotoConfirm={mockOnPhotoConfirm} />);

      const uploadBtn = screen.getByRole('button', {
        name: /CREATE_PATIENT_UPLOAD_PHOTO$/,
      });
      await user.click(uploadBtn);

      expect(
        screen.getByText(/CREATE_PATIENT_UPLOAD_PHOTO_MODAL_HEADING/),
      ).toBeInTheDocument();

      expect(
        screen.getByText('CREATE_PATIENT_NO_FILE_CHOSEN'),
      ).toBeInTheDocument();

      const validFile = new File(['test'], 'test.jpg', {
        type: 'image/jpeg',
      });
      Object.defineProperty(validFile, 'size', { value: 100 * 1024 });

      const input = screen.getByLabelText(
        /CREATE_PATIENT_UPLOAD_PHOTO_CHOOSE_FILE/,
      );
      await user.upload(input, validFile);

      await waitFor(() => {
        expect(screen.getByAltText('Preview')).toBeInTheDocument();
      });
    });

    it('should show error when file size exceeds 500KB limit', async () => {
      const user = userEvent.setup();
      render(<PatientPhotoUpload onPhotoConfirm={mockOnPhotoConfirm} />);

      await user.click(
        screen.getByRole('button', { name: /CREATE_PATIENT_UPLOAD_PHOTO$/ }),
      );

      const largeFile = new File(['test'], 'large.jpg', {
        type: 'image/jpeg',
      });
      Object.defineProperty(largeFile, 'size', { value: 600 * 1024 });

      const input = screen.getByLabelText(
        /CREATE_PATIENT_UPLOAD_PHOTO_CHOOSE_FILE/,
      );
      await user.upload(input, largeFile);

      expect(
        screen.getByText(/CREATE_PATIENT_UPLOAD_PHOTO_FILE_SIZE_ERROR/),
      ).toBeInTheDocument();
    });

    it('should close modal and cleanup on close button click', async () => {
      const user = userEvent.setup();
      render(<PatientPhotoUpload onPhotoConfirm={mockOnPhotoConfirm} />);

      await user.click(
        screen.getByRole('button', { name: /CREATE_PATIENT_UPLOAD_PHOTO$/ }),
      );

      const closeBtn = screen.getByRole('button', { name: /close/i });
      await user.click(closeBtn);

      expect(mockStop).toHaveBeenCalled();
      expect(
        screen.queryByText(/CREATE_PATIENT_UPLOAD_PHOTO_MODAL_HEADING/),
      ).not.toBeInTheDocument();
    });
  });

  describe('Capture modal functionality', () => {
    it('should open capture modal and start camera', async () => {
      const user = userEvent.setup();
      render(<PatientPhotoUpload onPhotoConfirm={mockOnPhotoConfirm} />);

      const captureBtn = screen.getByRole('button', {
        name: /CREATE_PATIENT_CAPTURE_PHOTO/,
      });
      await user.click(captureBtn);

      expect(
        screen.getByText(/CREATE_PATIENT_CAPTURE_PHOTO_MODAL_HEADING/),
      ).toBeInTheDocument();
      expect(mockStart).toHaveBeenCalled();
    });

    it('should handle camera capture and show preview with confirm/retake buttons', async () => {
      const user = userEvent.setup();
      mockCapture.mockReturnValue('data:image/png;base64,mockdata');

      render(<PatientPhotoUpload onPhotoConfirm={mockOnPhotoConfirm} />);

      await user.click(
        screen.getByRole('button', { name: /CREATE_PATIENT_CAPTURE_PHOTO/ }),
      );

      const captureBtn = screen.getAllByRole('button', {
        name: /CREATE_PATIENT_CAPTURE_PHOTO/,
      })[1];
      await user.click(captureBtn);

      expect(mockCapture).toHaveBeenCalled();

      await waitFor(() => {
        expect(mockStop).toHaveBeenCalled();
        expect(screen.getByAltText('Preview')).toBeInTheDocument();
        expect(
          screen.getByRole('button', {
            name: /CREATE_PATIENT_UPLOAD_PHOTO_CONFIRM/,
          }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole('button', {
            name: /CREATE_PATIENT_UPLOAD_PHOTO_RETAKE/,
          }),
        ).toBeInTheDocument();
      });
    });

    it('should handle camera permission error and close modal', async () => {
      const user = userEvent.setup();
      mockStart.mockRejectedValueOnce(new Error('Permission denied'));

      render(<PatientPhotoUpload onPhotoConfirm={mockOnPhotoConfirm} />);

      await user.click(
        screen.getByRole('button', { name: /CREATE_PATIENT_CAPTURE_PHOTO/ }),
      );

      await waitFor(() => {
        expect(global.alert).toHaveBeenCalledWith(
          'CREATE_PATIENT_CAMERA_ACCESS_ERROR',
        );
      });
    });
  });

  describe('Photo confirmation and removal', () => {
    it('should confirm photo, convert to JPEG base64, and call onPhotoConfirm', async () => {
      const user = userEvent.setup();
      render(<PatientPhotoUpload onPhotoConfirm={mockOnPhotoConfirm} />);

      await user.click(
        screen.getByRole('button', { name: /CREATE_PATIENT_UPLOAD_PHOTO$/ }),
      );

      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      Object.defineProperty(file, 'size', { value: 1024 });

      const input = screen.getByLabelText(
        /CREATE_PATIENT_UPLOAD_PHOTO_CHOOSE_FILE/,
      );
      await user.upload(input, file);

      const confirmBtn = screen.getByRole('button', {
        name: /CREATE_PATIENT_UPLOAD_PHOTO_CONFIRM/,
      });
      await user.click(confirmBtn);

      await waitFor(() => {
        expect(mockOnPhotoConfirm).toHaveBeenCalledWith(expect.any(String));
        expect(mockOnPhotoConfirm.mock.calls[0][0]).toBeTruthy();
      });
    });

    it('should remove confirmed photo and clear state', async () => {
      const user = userEvent.setup();
      render(<PatientPhotoUpload onPhotoConfirm={mockOnPhotoConfirm} />);

      await user.click(
        screen.getByRole('button', { name: /CREATE_PATIENT_UPLOAD_PHOTO$/ }),
      );

      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      Object.defineProperty(file, 'size', { value: 1024 });

      const input = screen.getByLabelText(
        /CREATE_PATIENT_UPLOAD_PHOTO_CHOOSE_FILE/,
      );
      await user.upload(input, file);

      await user.click(
        screen.getByRole('button', {
          name: /CREATE_PATIENT_UPLOAD_PHOTO_CONFIRM/,
        }),
      );

      await waitFor(() => {
        expect(screen.getByAltText('Patient')).toBeInTheDocument();
      });

      const removeBtn = screen.getByRole('button', {
        name: 'CREATE_PATIENT_UPLOAD_PHOTO_REMOVE',
      });
      await user.click(removeBtn);

      expect(
        screen.getByRole('button', { name: /CREATE_PATIENT_UPLOAD_PHOTO$/ }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /CREATE_PATIENT_CAPTURE_PHOTO/ }),
      ).toBeInTheDocument();
    });
  });
});
