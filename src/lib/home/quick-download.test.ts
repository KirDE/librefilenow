import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppSettings } from "$lib/stores/settings-store.svelte";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
import { downloadNow } from "./quick-download";

const LINK = "https://www.youtube.com/watch?v=sample";
const settings = {
  download: { default_output_dir: "C:\\Downloads", always_ask_path: false, video_quality: "1080p" },
} as unknown as AppSettings;

function backend(answers: Record<string, unknown>) {
  invoke.mockImplementation(async (cmd: string) => {
    const answer = answers[cmd];
    if (answer instanceof Error) throw answer;
    return answer ?? null;
  });
}
const sent = () => invoke.mock.calls.find(([cmd]) => cmd === "download_from_url")?.[1];

describe("downloadNow", () => {
  beforeEach(() => {
    invoke.mockReset();
    vi.stubGlobal("localStorage", { getItem: () => null });
  });

  it("applies the matching rule and the account used last, like Home", async () => {
    backend({
      detect_platform: { platform: "youtube", supported: true },
      preview_rule_match: { name: "Videos", then: { output_dir: "D:\\Videos", quality: "720p" } },
      cookies_accounts_for_url: {
        domain: "youtube.com",
        accounts: [
          { slug: "old", captured_at_ms: 5, last_used_at_ms: null },
          { slug: "work", captured_at_ms: 1, last_used_at_ms: 9 },
        ],
      },
    });
    expect(await downloadNow(LINK, settings)).toEqual({ started: true, rule: "Videos" });
    expect(sent()).toMatchObject({ outputDir: "D:\\Videos", cookieSlug: "work", quality: "1080p" });
  });

  it("still downloads when rules and accounts cannot be read", async () => {
    backend({
      detect_platform: { platform: "youtube", supported: true },
      preview_rule_match: new Error("no rules"),
      cookies_accounts_for_url: new Error("no cookies"),
    });
    expect(await downloadNow(LINK, settings)).toEqual({ started: true, rule: null });
    expect(sent()).toMatchObject({ outputDir: "C:\\Downloads", cookieSlug: null });
  });

  it("leaves links that need a decision to Home", async () => {
    backend({ detect_platform: { platform: "udemy", supported: true } });
    expect(await downloadNow(LINK, settings)).toEqual({ started: false, rule: null });
    expect(await downloadNow("magnet:?xt=urn:btih:aaa", settings)).toEqual({ started: false, rule: null });
    expect(sent()).toBeUndefined();
  });
});
