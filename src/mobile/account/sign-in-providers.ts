import { OAUTH_PROVIDERS, type OAuthProvider } from "../../../shared/account-api";

const KEY = "dusk.mobile.signInProviders";

/** The providers the account service last said were on; every one before it has ever answered on this phone. */
export function knownProviders(): readonly OAuthProvider[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(value)) return OAUTH_PROVIDERS.filter((provider) => value.includes(provider));
  } catch { /* storage off or unreadable */ }
  return OAUTH_PROVIDERS;
}

export function keepProviders(enabled: readonly OAuthProvider[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(enabled)); } catch { /* storage full or off */ }
}
