import { useEffect } from 'react';

export const APP_NAME = 'Encore';

/** Sets the tab title to "<title> · Encore" (or just "Encore") while the page is shown. */
export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : `${APP_NAME} — Event Tickets`;
  }, [title]);
}
