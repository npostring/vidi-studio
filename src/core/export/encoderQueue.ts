type QueuedEncoder = Pick<VideoEncoder | AudioEncoder, 'encodeQueueSize' | 'flush' | 'state'>;

// Upper bound of pending encode requests (~500MB RAM max for video) to prevent OOM.
export const ENCODER_QUEUE_LIMIT = 60;

// If the queue does not shrink for this long, assume the encoder is holding frames.
// Safari (VideoToolbox) can keep queued frames until flush() is called, which made
// the export hang forever at ~6% (= right after the queue reached the limit).
const STALL_FLUSH_MS = 1_000;

// A flush that takes longer than this is treated as a dead encoder so the user gets
// an actionable error instead of an endless progress bar.
const FLUSH_TIMEOUT_MS = 30_000;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const withTimeout = async <T>(promise: Promise<T>, ms: number, message: string): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        return await Promise.race([
            promise,
            new Promise<never>((_, reject) => {
                timer = setTimeout(() => {
                    // Prevent unhandled rejection if the original Promise rejects after timeout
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
 * Waits until the encoder queue drops to the limit.
 * Forces a flush when the queue stalls, and throws if the encoder never recovers.
 */
export const waitForEncoderQueue = async (
    encoder: QueuedEncoder,
    label: string,
    getAbortError?: () => Error | null,
) => {
    let lastSize = encoder.encodeQueueSize;
    let lastProgressAt = performance.now();

    while (encoder.encodeQueueSize > ENCODER_QUEUE_LIMIT) {
        const abortError = getAbortError?.();
        if (abortError) throw abortError;
        if (encoder.state !== 'configured') {
            throw new Error(`${label} stopped unexpectedly (state: ${encoder.state}).`);
        }

        await sleep(2);

        const afterSleepAbort = getAbortError?.();
        if (afterSleepAbort) throw afterSleepAbort;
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
        lastSize = encoder.encodeQueueSize;
        lastProgressAt = performance.now();
    }
};
