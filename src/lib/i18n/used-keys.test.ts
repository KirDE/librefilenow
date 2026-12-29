import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import en from "./en.json";

const routes = readdirSync("src/routes", { recursive: true, encoding: "utf8" })
  .filter((name) => /\.(svelte|ts)$/.test(name) && !name.endsWith(".test.ts"))
  .map((name) => resolve("src/routes", name));

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith("$lib")
    ? spec.replace("$lib", resolve("src/lib"))
    : spec.startsWith("$components")
      ? spec.replace("$components", resolve("src/components"))
      : spec.startsWith(".")
        ? join(dirname(from), spec)
        : null;
  if (!base) return null;
  const file = ["", ".ts", ".js", "/index.ts"].map((end) => base + end).find((path) => existsSync(path) && statSync(path).isFile());
  return file && /\.(svelte|ts)$/.test(file) ? resolve(file) : null;
}

/** Every file a page can really load. Components nobody imports show nothing. */
function reachable(): Map<string, string> {
  const seen = new Map<string, string>();
  const queue = [...routes];
  for (let path = queue.pop(); path; path = queue.pop()) {
    if (seen.has(path)) continue;
    const text = readFileSync(path, "utf8");
    seen.set(path, text);
    for (const m of text.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) {
      const next = resolveImport(path, m[1]);
      if (next) queue.push(next);
    }
  }
  return seen;
}

const exists = (key: string) =>
  typeof key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en) === "string";

describe("translation keys in the code", () => {
  it("all exist, so no raw key is ever shown", () => {
    const files = reachable();
    expect(files.size).toBeGreaterThan(300);
    const missing = [...files].flatMap(([path, text]) =>
      [...text.matchAll(/(?:\$t|\btr|get\(t\))\(\s*(["'])([\w-]+(?:\.[\w-]+)+)\1/g)]
        .map((m) => m[2])
        .filter((key) => !exists(key))
        .map((key) => `${path}: ${key}`),
    );
    expect(missing).toEqual([]);
  });
});
