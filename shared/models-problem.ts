/** Why an API provider's model list didn't load: it doesn't serve the place its caller runs, refused the key, or didn't answer. */
export type ModelsProblem = "region" | "auth" | "unreachable";
