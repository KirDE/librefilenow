import { afterEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { installBridge, message } from "./bridge";
import { createEvents } from "./events";
import { request } from "./http";

afterEach(() => vi.unstubAllGlobals());

describe("browser transport", () => {
  it("returns Tauri's exact button labels to ask() and confirm()", () => {
    const confirm = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal("window", { confirm });
    expect(message("?", "YesNo")).toBe("Yes");
    expect(message("?", "OkCancel")).toBe("Cancel");
    expect(message("?", { OkCancelCustom: ["Start", "Stop"] })).toBe("Start");
  });

  it("forwards application commands and handles platform queries locally", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ result: { id: 7 } }));
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("window", { addEventListener: vi.fn() });
    installBridge();
    expect(await invoke("plugin:app|version")).toBe(__APP_VERSION__);
    expect(await invoke("rpc_set_idle_stats")).toBeUndefined();
    expect(await invoke("sync_tray_labels")).toBeUndefined();
    expect(await invoke("get_settings", {})).toEqual({ id: 7 });
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe("/api/invoke");
    expect(options.method).toBe("POST");
    expect(options.headers.get("X-LFN")).toBe("1");
    expect(JSON.parse(options.body)).toEqual({ cmd: "get_settings", args: {} });
  });

  it("preserves structured command errors", async () => {
    const error = { code: "busy" };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error })));
    await expect(request("/api/invoke", {})).rejects.toEqual(error);
  });

  it("shares subscriptions, restores them on restart and unregisters callbacks", async () => {
    const initial = { event: "queue-state-update", payload: [1] };
    const next = { event: "queue-state-update", payload: [2] };
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ boot: "a", cursor: 1, events: [initial] }))
      .mockResolvedValueOnce(Response.json({ boot: "b", cursor: 2, events: [next] }))
      .mockResolvedValueOnce(Response.json({ result: 1 }))
      .mockResolvedValueOnce(Response.json({ result: 1 }))
      .mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal("fetch", fetch);
    const events = createEvents();
    const first = vi.fn(), second = vi.fn();
    const [id] = await Promise.all([
      events.listen(initial.event, events.transformCallback(first)),
      events.listen(initial.event, events.transformCallback(second)),
    ]);
    await vi.waitFor(() => expect(second).toHaveBeenCalledTimes(2));
    expect(first).toHaveBeenCalledWith({ ...initial, id });
    expect(first).toHaveBeenCalledWith({ ...next, id });
    expect(fetch.mock.calls.filter(([url]) => url === "/api/invoke")).toHaveLength(2);
    events.unregister(id);
    events.deliver(next);
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(3);
  });
});
