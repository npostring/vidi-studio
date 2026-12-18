type QueuedEncoder = Pick<VideoEncoder | AudioEncoder, 'encodeQueueSize' | 'flush' | 'state'> & {
  addEventListener?: (type: 'dequeue', listener: () => void, options?: AddEventListenerOptions) => void;
  removeEventListener?: (type: 'dequeue', listener: () => void) => void;
};

// Queue limit that keeps the HW pipeline fed while preventing VRAM/RAM exhaustion and WebGL context loss at high resolutions
export const ENCODER_QUEUE_LIMIT = 24;

// Threshold for detecting stalls where Safari (VideoToolbox) buffers frames until flush()
const STALL_FLUSH_MS = 1_000;
const FLUSH_TIMEOUT_MS = 30_000;

const waitDequeueOrTimeout = (encoder: QueuedEncoder, ms: number): Promise<void> =>
  new Promise(resolve => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      encoder.removeEventListener?.('dequeue', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    encoder.addEventListener?.('dequeue', finish, { once: true });
  });

const withTimeout = async <T>(promise: Promise<T>, ms: number, message: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          promise.catch(() => {});
          reject(new Error(message));
        }, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Waits until the encoder queue size drops to or below the limit.
 * Returns true if encoder.flush() was triggered mid-way to recover from a stall
 * (so the caller can mark the next frame with keyFrame: true).
 */
export const waitForEncoderQueue = async (
  encoder: QueuedEncoder,
  label: string,
  getAbortError?: () => Error | null,
): Promise<boolean> => {
  let lastSize = encoder.encodeQueueSize;
  let lastProgressAt = performance.now();
  let forcedFlush = false;

  while (encoder.encodeQueueSize > ENCODER_QUEUE_LIMIT) {
    const abortError = getAbortError?.();
    if (abortError) throw abortError;
    if (encoder.state !== 'configured') {
      throw new Error(`${label} stopped unexpectedly (state: ${encoder.state}).`);
    }

    await waitDequeueOrTimeout(encoder, 4);

    const afterWaitAbort = getAbortError?.();
    if (afterWaitAbort) throw afterWaitAbort;
    if (encoder.state !== 'configured') {
      throw new Error(`${label} stopped unexpectedly (state: ${encoder.state}).`);
    }

    const size = encoder.encodeQueueSize;
    if (size < lastSize) {
      lastSize = size;
      lastProgressAt = performance.now();
      continue;
    }
    if (performance.now() - lastProgressAt < STALL_FLUSH_MS) continue;

    await withTimeout(
      encoder.flush(),
      FLUSH_TIMEOUT_MS,
      `${label} stalled. This browser may not support this export setting; please try Google Chrome.`,
    );
    forcedFlush = true;
    lastSize = encoder.encodeQueueSize;
    lastProgressAt = performance.now();
  }

  return forcedFlush;
};
