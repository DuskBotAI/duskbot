let refusal: string | null = null, terms: string | null = null;
/** the service kept a trial back and said why; null forgets it */
export const setRefusal = (message: string | null, isTerms = false) => { refusal = message; if (isTerms) terms = message; };
/** what a page says when checkout() answered false */
export const checkoutProblem = () => refusal ?? "checkout didn't open. try again.";
/** how a page shows it: what a paid trial charges is information in the quiet colour, anything else is an error */
export const problemLook = (text: string | null | undefined) => (text && text === terms ? { role: "status", tone: "text-ink-3" } : { role: "alert", tone: "text-bad" });
