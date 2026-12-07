// What a failed model list read means for the person, in one word; the provider's own words stay in the log.
import type { ModelsProblem } from "../../shared/models-problem.ts";
import { REGION_BLOCKED } from "./retry.ts";

export async function modelsProblemOf(response: Response, provider: string): Promise<ModelsProblem> {
  const body = await response.text().catch(() => "");
  console.warn(`${provider}: model list answered HTTP ${response.status} ${body.slice(0, 300)}`);
  // OpenAI answers a blocked country with 403 "unsupported_country_region_territory": read before the 403 of auth
  if (response.status === 451 || REGION_BLOCKED.test(body)) return "region";
  if (response.status === 401 || response.status === 403) return "auth";
  return "unreachable";
}

export function unreachableModels(cause: unknown, provider: string): ModelsProblem {
  console.warn(`${provider}: model list unreachable ${cause instanceof Error ? cause.message : String(cause)}`);
  return "unreachable";
}
