import { EVENTS } from '../data/analytics';
import { pagePath } from '../lib/paths';
import { POPUP_SEEN_KEY, popupActive } from '../lib/popup';
import { track } from './analytics';
import { rescueClip } from './clip-rescue';
import { define, prefersReducedMotion } from './define';

/** How long the still may take to arrive before the popup opens without waiting for it. */
const ART_WAIT = 2500;

/**
 * A popup that greets the visitor for a few days and then stops by itself (POPUP in src/data/popup.ts).
 * The site is static, so the visitor's own clock decides: inside the window (`data-from`, `data-until`) the
 * dialog opens a moment after the page does (`data-delay`, ms); outside it nothing happens, with no deploy.
 *
 * It shows once per visit: the visit remembers the popup's `data-id` in session storage, so the next page
 * stays clear and a new visit sees it again. It never opens on the pages listed in `data-skip` (the booking
 * page), over another open dialog, or where the browser gives no storage to remember the visit in.
 * Closing: its button, Escape, a click on the backdrop. Counted: each showing, and each click through.
 * It opens with focus on the dialog itself: a screen reader hears its name, and no control is ringed or
 * armed for a stray Enter. Tab then reaches Close, then the action.
 *
 * The clip is silent and is fetched only when the popup opens. It plays over its still and loops while the
 * popup is open. With reduced motion, or where the browser refuses to play, the still stays.
 *
 * Markup: a <dialog tabindex="-1"> holding a [data-popup-close] button, links marked [data-popup-go], and a
 * still (<img>) with a <video muted loop playsinline preload="none"> over it.
 */
export class EntryPopup extends HTMLElement {
  private timer: ReturnType<typeof setTimeout> | undefined;

  connectedCallback(): void {
    this.dialog?.addEventListener('click', this.onDialogClick);
    this.dialog?.addEventListener('close', this.onClose);
    if (!this.due()) return;
    this.timer = setTimeout(() => void this.open(), Number(this.dataset.delay ?? 0));
  }

  disconnectedCallback(): void {
    clearTimeout(this.timer);
    this.dialog?.removeEventListener('click', this.onDialogClick);
    this.dialog?.removeEventListener('close', this.onClose);
  }

  private get dialog(): HTMLDialogElement | null {
    return this.querySelector('dialog');
  }

  /** Inside the popup's days, on a page it may cover, in a visit that has not seen it. */
  private due(): boolean {
    const { id, from, until, skip = '' } = this.dataset;
    if (!id || !from || !until || !popupActive({ from, until }, Date.now())) return false;
    if (skip.split(/\s+/).includes(pagePath(location.pathname))) return false;
    try {
      return sessionStorage.getItem(POPUP_SEEN_KEY) !== id;
    } catch {
      return false;
    }
  }

  private async open(): Promise<void> {
    const { dialog } = this;
    if (!dialog || dialog.open || document.querySelector('dialog[open]')) return;
    try {
      sessionStorage.setItem(POPUP_SEEN_KEY, this.dataset.id!);
    } catch {
      return;
    }
    await this.art();
    if (!this.isConnected || dialog.open || document.querySelector('dialog[open]')) return;
    dialog.showModal();
    dialog.focus();
    track(EVENTS.popupView, { id: this.dataset.id!, path: location.pathname });
    this.play();
  }

  /** The still is fetched only now, and the popup waits for it: it never opens as an empty frame. */
  private art(): Promise<unknown> {
    const img = this.querySelector('img');
    if (!img || typeof img.decode !== 'function') return Promise.resolve();
    img.loading = 'eager';
    return Promise.race([img.decode().catch(() => {}), new Promise((resolve) => setTimeout(resolve, ART_WAIT))]);
  }

  /** The clip shows over its still from its first played frame; until then, and if it never plays, the still. */
  private play(): void {
    const video = this.querySelector('video');
    if (!video || prefersReducedMotion()) return;
    video.muted = true;
    const start = (): void => {
      if (this.dialog?.open) void video.play()?.catch?.(() => {});
    };
    video.addEventListener('playing', () => this.toggleAttribute('data-playing', true), { once: true });
    rescueClip(video, start);
    start();
  }

  private onClose = (): void => {
    this.querySelector('video')?.pause();
  };

  /** A click on the dialog itself is a click on its backdrop; the close button and the links are inside it. */
  private onDialogClick = (event: MouseEvent): void => {
    const target = event.target as Element;
    if (target.closest('[data-popup-go]')) track(EVENTS.popupClick, { id: this.dataset.id!, path: location.pathname });
    else if (target === this.dialog || target.closest('[data-popup-close]')) this.dialog?.close();
  };
}

define('entry-popup', EntryPopup);
