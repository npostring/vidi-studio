import { useCallback, useRef } from 'react';

type ErrorTexts = {
  errorDialogTitle: string;
  errorDialogContext: (context: string) => string;
};

type UseErrorReporterArgs = {
  text: ErrorTexts;
  setStatusMessage: (message: string) => void;
  setErrorDialogTitle: (title: string | null) => void;
  setErrorDialogMessage: (message: string | null) => void;
  setErrorDialogDetails: (details: string | null) => void;
  setErrorDialogOpen: (open: boolean) => void;
};

export const useErrorReporter = ({
  text,
  setStatusMessage,
  setErrorDialogTitle,
  setErrorDialogMessage,
  setErrorDialogDetails,
  setErrorDialogOpen,
}: UseErrorReporterArgs) => {
  const lastErrorRef = useRef<{ key: string; at: number } | null>(null);

  const formatErrorDetails = useCallback((context: string, error: unknown) => {
    let summary = 'Unknown error';
    let detailBody = '';

    if (error instanceof Error) {
      summary = (error.message || error.name || 'Unknown error').trim();
      const parts = [`name: ${error.name || 'Error'}`, `message: ${error.message || '(empty)'}`];
      const stack = typeof error.stack === 'string' ? error.stack.trim() : '';
      if (stack) parts.push(`stack:\n${stack}`);
      detailBody = parts.join('\n');
    } else if (typeof error === 'string') {
      summary = error.trim() || 'Unknown error';
      detailBody = error;
    } else {
      try {
        detailBody = JSON.stringify(error, null, 2);
      } catch {
        detailBody = String(error);
      }
      summary = detailBody.split('\n')[0]?.trim() || 'Unknown error';
    }

    const details = [text.errorDialogContext(context), detailBody].join('\n\n');
    return { summary, details };
  }, [text]);

  const reportError = useCallback((context: string, error: unknown) => {
    const { summary, details } = formatErrorDetails(context, error);
    const dedupeKey = `${context}::${summary}`;
    const now = Date.now();
    const last = lastErrorRef.current;
    if (last && last.key === dedupeKey && now - last.at < 2500) return;
    lastErrorRef.current = { key: dedupeKey, at: now };

    setStatusMessage(`${text.errorDialogTitle}: ${context} - ${summary}`);
    setErrorDialogTitle(text.errorDialogTitle);
    setErrorDialogMessage(summary);
    setErrorDialogDetails(details);
    setErrorDialogOpen(true);
  }, [
    formatErrorDetails,
    setErrorDialogDetails,
    setErrorDialogMessage,
    setErrorDialogOpen,
    setErrorDialogTitle,
    setStatusMessage,
    text,
  ]);

  return { reportError };
};
