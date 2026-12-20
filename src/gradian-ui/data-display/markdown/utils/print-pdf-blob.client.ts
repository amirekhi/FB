'use client';

/**
 * Opens the browser print dialog for a PDF blob (hidden iframe).
 * Always settles when the dialog closes or is cancelled (iframe `afterprint`
 * is unreliable for PDF documents in Chromium).
 */
export function printPdfBlob(blob: Blob): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Print is only available in the browser'));
      return;
    }

    const url = URL.createObjectURL(blob);
    const iframe = document.createElement('iframe');
    iframe.setAttribute('title', 'Print document');
    iframe.setAttribute('aria-hidden', 'true');
    Object.assign(iframe.style, {
      position: 'fixed',
      right: '0',
      bottom: '0',
      width: '0',
      height: '0',
      border: '0',
      visibility: 'hidden',
    });
    document.body.appendChild(iframe);

    let settled = false;
    let printInvoked = false;
    let focusTimer: number | undefined;
    let fallbackTimer: number | undefined;

    const cleanup = () => {
      if (focusTimer !== undefined) window.clearTimeout(focusTimer);
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
      window.removeEventListener('focus', onWindowFocus);
      iframe.remove();
      URL.revokeObjectURL(url);
    };

    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn();
    };

    const finishOk = () => settle(() => resolve());

    const onWindowFocus = () => {
      if (!printInvoked) return;
      // Dialog closed (print or cancel) — Chromium often skips iframe afterprint for PDFs.
      focusTimer = window.setTimeout(finishOk, 250);
    };

    window.addEventListener('focus', onWindowFocus);

    iframe.onerror = () => {
      settle(() => reject(new Error('Failed to load PDF for printing')));
    };

    iframe.onload = () => {
      const win = iframe.contentWindow;
      if (!win) {
        settle(() => reject(new Error('Failed to open print preview')));
        return;
      }

      win.addEventListener('afterprint', finishOk, { once: true });

      try {
        win.focus();
        printInvoked = true;
        win.print();
        // Safety if neither afterprint nor window focus fires (some embedded PDF viewers).
        fallbackTimer = window.setTimeout(finishOk, 8_000);
      } catch (error) {
        settle(() => {
          reject(error instanceof Error ? error : new Error('Print failed'));
        });
      }
    };

    iframe.src = url;
  });
}
