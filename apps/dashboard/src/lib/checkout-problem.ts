let refusal: string | null = null;
/** the service kept a trial back and said why; null forgets it */
export const setRefusal = (message: string | null) => { refusal = message; };
/** what a page says when checkout() answered false */
export const checkoutProblem = () => refusal ?? "checkout didn't open. try again.";
