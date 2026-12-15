/**
 * The popup that greets a visitor for a few days and then stops by itself (EntryPopup, in the layout).
 * The visitor's own clock decides (src/scripts/entry-popup.ts), so nothing has to be deployed when it ends.
 * Set to null once it is over: the pages then ship without it.
 *
 * Kept apart from site.ts so the browser tests, which run outside the build, can read the same dates.
 *
 * Now: the game DinesDay at /dinesday (since 2026-12-15 the Premiere Arcade, four games), with the game's own
 * intro as a silent clip. Owner, 2026-12-15: it shows from Wednesday 16 December, 08:00 in Almaty, and stops
 * on Monday 21 December, 08:00 in Almaty (UTC+5, so 03:00 UTC on both days). The news bar stays as it is.
 */
export const POPUP: {
  /** Remembered per visit (session storage), so the popup shows once in it. Change it for a new popup. */
  id: string;
  href: string;
  /** The dialog's name, for screen readers. */
  label: string;
  title: string;
  line: string;
  cta: string;
  /** Pages the popup never covers. */
  skip: readonly string[];
  from: string;
  until: string;
} | null = {
  id: 'dinesday',
  href: '/dinesday',
  label: 'DinesDay, a free game by Aldente AI',
  title: 'Spice or Doom?',
  line: 'Pick a side and play four kitchen games.',
  cta: 'Play now',
  skip: ['/demo'],
  from: '2026-12-16T03:00:00Z',
  until: '2026-12-21T03:00:00Z',
};
