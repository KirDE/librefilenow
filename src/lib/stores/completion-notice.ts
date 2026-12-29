/**
 * Who tells the user that a download has finished. Home does it itself, with the
 * print and a line under the field, so a toast does not cover the picture.
 */
type Announcer = (name: string) => boolean;
let announcer: Announcer | null = null;

/** The announcer returns false when it cannot show the news right now. */
export function setCompletionAnnouncer(next: Announcer | null) {
  announcer = next;
}

export function announceCompletion(name: string): boolean {
  return announcer?.(name) ?? false;
}
