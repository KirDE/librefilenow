import { extractUrls } from "$lib/home/librebox-controller";

/** What the window received: paths on disk, dragged text, or both. */
export type Dropped = { paths?: string[]; texts?: string[] };

const isTorrent = (path: string) => /\.torrent$/i.test(path);
const isList = (path: string) => /\.txt$/i.test(path);

/** Two spellings of one address, such as `HTTPS://Example.com` and `https://example.com/`, are one link. */
function sameLinkKey(link: string): string {
  try {
    return new URL(link).href;
  } catch {
    return link;
  }
}

export function mergeLinks(...groups: string[][]): string[] {
  const seen = new Map<string, string>();
  for (const link of groups.flat()) {
    const clean = link.trim();
    if (clean && !seen.has(sameLinkKey(clean))) seen.set(sameLinkKey(clean), clean);
  }
  return [...seen.values()];
}

/** `text/uri-list` marks comments with "#"; a plain list of links often does too. */
export function linksFromText(text: string): string[] {
  return mergeLinks(
    text
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith("#"))
      .map(extractUrls)
      .flat(),
  );
}

/**
 * Everything downloadable in a drop, once each and in the order it was dropped.
 * `readList` turns the path of a .txt file into its links; a list that cannot be
 * read adds nothing, so the rest of the drop still counts.
 */
export async function collectDrop(dropped: Dropped, readList: (path: string) => Promise<string[]>): Promise<string[]> {
  const fromPaths = await Promise.all(
    (dropped.paths ?? []).map(async (path) => {
      if (isTorrent(path)) return [path];
      if (isList(path)) return readList(path).catch(() => []);
      return [];
    }),
  );
  return mergeLinks(...fromPaths, ...(dropped.texts ?? []).map(linksFromText));
}
