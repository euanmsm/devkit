// ============================================================================
// Wheel Latch
// ============================================================================
//
// Holds one trackpad gesture to the target its first wheel event picked, its
// fling included, until the wheel has been still a moment.

const GESTURE_GAP_MS = 150;

/**
 * Picks the target a wheel event goes to, keeping the gesture's first pick.
 *
 * @param latch - The gesture so far, `{ target, at }`, or null
 * @param target - Where this event would go on its own
 * @param now - The event's time in milliseconds
 * @returns The latch, its target the one this event goes to
 */
export function latchWheel(latch, target, now) {
  if (latch && now - latch.at < GESTURE_GAP_MS) return { ...latch, at: now };
  return { target, at: now };
}
