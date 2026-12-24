/** Calls `apply` with each value, but values delivered before `release()` wait and then apply in their order. */
export function heldUntilReleased(apply) {
  let held = [];
  return {
    deliver(value) {
      if (held) held.push(value);
      else apply(value);
    },
    release() {
      const waiting = held ?? [];
      held = null;
      for (const value of waiting) apply(value);
    },
  };
}
