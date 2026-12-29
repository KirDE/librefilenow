/** What the user has already decided for a site: download rules and saved cookie accounts. */
import { invoke } from "@tauri-apps/api/core";

export type CookieAccount = {
  slug: string;
  alias: string;
  captured_at_ms: number;
  cookie_count: number;
  last_used_at_ms: number | null;
};

type RuleMatch = { name: string; then: { output_dir?: string | null; quality?: string | null } };
type Target = { outputDir: string; quality: string };

/**
 * Applies the first rule that matches. A rule fills in what was not chosen by
 * hand, and a rule that cannot be read never stops the download.
 */
export async function applyRule(url: string, platform: string, chosen: Target): Promise<Target & { rule: string | null }> {
  try {
    const hit = await invoke<RuleMatch | null>("preview_rule_match", { url, platform });
    if (hit) {
      return {
        outputDir: hit.then.output_dir || chosen.outputDir,
        quality: chosen.quality || hit.then.quality || "",
        rule: hit.name,
      };
    }
  } catch {}
  return { ...chosen, rule: null };
}

/** Saved accounts for a link, the one used last first: that is the one to use by default. */
export async function savedAccounts(url: string): Promise<{ domain: string; accounts: CookieAccount[] }> {
  const { domain, accounts } = await invoke<{ domain: string; accounts: CookieAccount[] }>("cookies_accounts_for_url", { url });
  const used = (a: CookieAccount) => a.last_used_at_ms ?? a.captured_at_ms;
  return { domain, accounts: accounts.slice().sort((a, b) => used(b) - used(a)) };
}
