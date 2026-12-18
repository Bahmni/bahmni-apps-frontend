import { useEffect } from 'react';

/** Sets `document.title` while the caller is mounted and restores the previous title on unmount. */
export const useDocumentTitle = (title: string): void => {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = title;
    return () => {
      document.title = previousTitle;
    };
  }, [title]);
};
