import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

interface BedAnnouncement {
  /** Text of the polite live region; non-empty only for the navigation a bed click started. */
  announcement: string | null;
  /** Queues `text` for the navigation the caller is about to start. */
  announceNext: (text: string) => void;
}

/**
 * Announcement of a patient switch (FR-BED-037): the text is shown only for the navigation a click started, and any
 * later navigation (Back, Forward, links) clears it, so history moves announce nothing.
 */
export const useBedAnnouncement = (): BedAnnouncement => {
  const { key } = useLocation();
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const pending = useRef<string | null>(null);

  useEffect(() => {
    setAnnouncement(pending.current);
    pending.current = null;
  }, [key]);

  const announceNext = useCallback((text: string) => {
    pending.current = text;
  }, []);

  return { announcement, announceNext };
};
