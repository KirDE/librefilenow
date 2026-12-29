import { invoke } from "@tauri-apps/api/core";

/** Shows a file in the system file manager; opens it when that is not possible. */
export async function revealFile(path: string | null): Promise<void> {
  if (!path) return;
  try {
    await invoke("reveal_file", { path });
  } catch {
    try {
      await invoke("open_path_default", { path });
    } catch {}
  }
}
