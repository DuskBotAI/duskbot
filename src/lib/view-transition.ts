const ignore = () => {};

/** A skipped or aborted view transition rejects ready, updateCallbackDone and finished (Chromium: "Transition was skipped",
 * "Transition was aborted because of invalid state"); the page change itself still lands, so none of them is an error. */
export function quietViewTransition(transition: ViewTransition): ViewTransition {
  transition.ready.catch(ignore);
  transition.updateCallbackDone.catch(ignore);
  transition.finished.catch(ignore);
  return transition;
}

/** Runs once the transition is over, however it ended. */
export function afterViewTransition(transition: ViewTransition, done: () => void): void {
  transition.finished.then(done, done);
}
