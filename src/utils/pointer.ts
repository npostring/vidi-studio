export const safeSetPointerCapture = (target: Element, pointerId: number) => {
  try {
    target.setPointerCapture(pointerId);
  } catch {
    // Ignore NotFoundError / InvalidStateError on Safari/Firefox or with multi-touch/synthetic events
  }
};

export const safeReleasePointerCapture = (target: Element, pointerId: number) => {
  try {
    if (target.hasPointerCapture(pointerId)) {
      target.releasePointerCapture(pointerId);
    }
  } catch {
    // Ignore already-released or invalid pointerId
  }
};
