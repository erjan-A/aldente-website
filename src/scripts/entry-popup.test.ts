// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queued } from './analytics';
import { POPUP_SEEN_KEY } from '../lib/popup';
import './entry-popup';
import { mount } from './test-utils';

const fixture = `
<entry-popup data-id="dinesday" data-from="2026-12-16T03:00:00Z" data-until="2026-12-21T03:00:00Z" data-skip="/demo" data-delay="800">
  <dialog aria-label="DinesDay, a free game by Aldente AI" tabindex="-1">
    <button type="button" data-popup-close>Close</button>
    <a id="art" href="#game" data-popup-go tabindex="-1" aria-hidden="true"><img src="/still.webp" alt="" /><video src="/media/dinesday-intro.mp4" muted loop playsinline preload="none"></video></a>
    <div><h2>Spice or Doom?</h2><p>Pick a side.</p><a id="go" href="#game" data-popup-go>Play <b>now</b></a></div>
  </dialog>
</entry-popup>`;

const dialog = () => document.querySelector('dialog')!;
const video = () => document.querySelector('video')!;
const enter = async (path: string, when: string) => {
  vi.setSystemTime(new Date(when));
  window.history.replaceState(null, '', path);
  mount(fixture);
  await vi.advanceTimersByTimeAsync(800);
};

describe('<entry-popup>', () => {
  let play: ReturnType<typeof vi.spyOn>;
  let pause: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    queued.length = 0;
    sessionStorage.clear();
    play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue(undefined);
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('opens a moment after the visitor enters, inside its days, and counts the view', async () => {
    vi.setSystemTime(new Date('2026-12-17T10:00:00Z'));
    window.history.replaceState(null, '', '/');
    mount(fixture);
    await vi.advanceTimersByTimeAsync(700);
    expect(dialog().open).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(dialog().open).toBe(true);
    expect(queued).toEqual([['Popup view', { id: 'dinesday', path: '/' }]]);
    // Focus is on the dialog itself: nothing is armed for a stray Enter.
    expect(document.activeElement).toBe(dialog());
  });

  it('switches off by itself: closed before its first moment and from its last', async () => {
    await enter('/', '2026-12-16T02:59:59Z');
    expect(dialog().open).toBe(false);
    await enter('/', '2026-12-21T03:00:00Z');
    expect(dialog().open).toBe(false);
    await enter('/', '2027-03-01T00:00:00Z');
    expect(dialog().open).toBe(false);
    expect(queued).toEqual([]);
    expect(play).not.toHaveBeenCalled();
  });

  it('shows from its first moment: Wednesday 16 December, 08:00 in Almaty', async () => {
    await enter('/', '2026-12-16T03:00:00Z');
    expect(dialog().open).toBe(true);
  });

  it('shows to the minute before its last, wherever the visitor is', async () => {
    // Monday 21 December, 07:59 in Almaty.
    await enter('/', '2026-12-21T02:59:00Z');
    expect(dialog().open).toBe(true);
  });

  it('shows once per visit', async () => {
    await enter('/', '2026-12-17T10:00:00Z');
    expect(dialog().open).toBe(true);
    expect(sessionStorage.getItem(POPUP_SEEN_KEY)).toBe('dinesday');
    await enter('/pricing', '2026-12-17T10:05:00Z');
    expect(dialog().open).toBe(false);
    expect(queued).toHaveLength(1);
  });

  it('never covers the booking page, and the visit keeps its one showing', async () => {
    await enter('/demo', '2026-12-17T10:00:00Z');
    expect(dialog().open).toBe(false);
    expect(sessionStorage.getItem(POPUP_SEEN_KEY)).toBeNull();
    await enter('/demo.html', '2026-12-17T10:00:00Z');
    expect(dialog().open).toBe(false);
    await enter('/', '2026-12-17T10:01:00Z');
    expect(dialog().open).toBe(true);
  });

  it('does not open over another open dialog', async () => {
    vi.setSystemTime(new Date('2026-12-17T10:00:00Z'));
    window.history.replaceState(null, '', '/');
    mount(`<dialog id="other" open></dialog>${fixture}`);
    await vi.advanceTimersByTimeAsync(800);
    expect(document.querySelector<HTMLDialogElement>('entry-popup dialog')!.open).toBe(false);
    expect(sessionStorage.getItem(POPUP_SEEN_KEY)).toBeNull();
  });

  it('stays closed where the browser gives no storage to remember the visit in', async () => {
    vi.stubGlobal('sessionStorage', {
      getItem() {
        throw new Error('denied');
      },
    });
    await enter('/', '2026-12-17T10:00:00Z');
    expect(dialog().open).toBe(false);
    vi.unstubAllGlobals();
  });

  it('plays the silent clip while it is open and holds it when it closes', async () => {
    await enter('/', '2026-12-17T10:00:00Z');
    expect(video().muted).toBe(true);
    expect(play).toHaveBeenCalledTimes(1);
    // The clip shows over its still from its first played frame.
    expect(document.querySelector('entry-popup')!.hasAttribute('data-playing')).toBe(false);
    video().dispatchEvent(new Event('playing'));
    expect(document.querySelector('entry-popup')!.hasAttribute('data-playing')).toBe(true);
    dialog().close();
    dialog().dispatchEvent(new Event('close'));
    expect(pause).toHaveBeenCalled();
  });

  it('keeps the still with reduced motion: the clip is never asked for', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: /reduce/.test(query), addEventListener() {}, removeEventListener() {} }));
    await enter('/', '2026-12-17T10:00:00Z');
    expect(dialog().open).toBe(true);
    expect(play).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('closes from its button and from a click on the backdrop, not from a click inside', async () => {
    await enter('/', '2026-12-17T10:00:00Z');
    dialog().querySelector('h2')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(dialog().open).toBe(true);
    dialog().querySelector<HTMLElement>('[data-popup-close]')!.click();
    expect(dialog().open).toBe(false);

    sessionStorage.clear();
    await enter('/', '2026-12-17T10:10:00Z');
    expect(dialog().open).toBe(true);
    dialog().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(dialog().open).toBe(false);
  });

  it('counts a click through, from the button or from the clip', async () => {
    await enter('/pricing', '2026-12-17T10:00:00Z');
    queued.length = 0;
    document.querySelector<HTMLElement>('#go b')!.click();
    document.querySelector<HTMLElement>('#art video')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(queued).toEqual([
      ['Popup click', { id: 'dinesday', path: '/pricing' }],
      ['Popup click', { id: 'dinesday', path: '/pricing' }],
    ]);
  });
});
