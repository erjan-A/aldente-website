/** The days an entry popup shows: from its first moment up to, not including, its last. ISO dates. */
export interface PopupWindow {
  from: string;
  until: string;
}

/** Session storage: the id of the popup this visit has already seen (see src/scripts/entry-popup.ts). */
export const POPUP_SEEN_KEY = 'aldente-popup';

/** True while the popup's window is open. A date that cannot be read keeps it off. */
export function popupActive({ from, until }: PopupWindow, now: number): boolean {
  return now >= Date.parse(from) && now < Date.parse(until);
}
