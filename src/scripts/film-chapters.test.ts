// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queued } from './analytics';
import './film-chapters';
import { mount } from './test-utils';

const fixture = `
<film-chapters data-track="Hero view">
  <video src="/media/film-stage.mp4" muted loop playsinline controls></video>
  <ul>
    <li id="card-title" data-chapter="-1">See it work.</li>
    <li id="card-0" data-chapter="0">Rung up while staff build it.</li>
    <li id="card-1" data-chapter="1">Checked before pickup.</li>
  </ul>
  <button id="chip-0" type="button" data-from="3.2" data-until="9.7">Tab</button>
  <button id="chip-1" type="button" data-from="9.7" data-until="16.2">Verify</button>
  <button id="toggle" type="button" data-toggle data-label-play="Play the film" data-label-pause="Pause the film" aria-label="Play the film"></button>
</film-chapters>`;

const host = () => document.querySelector<HTMLElement>('film-chapters')!;
const video = () => document.querySelector('video')!;
const chip = (i: number) => document.getElementById(`chip-${i}`) as HTMLButtonElement;
const on = (ids: string[]) => ids.filter((id) => document.getElementById(id)!.classList.contains('is-on'));
const chipsOn = () => on(['chip-0', 'chip-1']);
const cardsOn = () => on(['card-title', 'card-0', 'card-1']);

const toggle = () => document.getElementById('toggle') as HTMLButtonElement;

/** The film's clock and state, as the test sets them: happy-dom plays nothing. */
let now = 0;
let paused = true;
const playing = (on: boolean) => {
  paused = !on;
  video().dispatchEvent(new Event(on ? 'play' : 'pause'));
};
const at = (seconds: number) => {
  now = seconds;
  video().dispatchEvent(new Event('timeupdate'));
};

describe('<film-chapters>', () => {
  let play: ReturnType<typeof vi.spyOn>;
  let pause: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    now = 0;
    paused = true;
    queued.length = 0;
    play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockImplementation(() => paused);
    vi.spyOn(HTMLMediaElement.prototype, 'currentTime', 'get').mockImplementation(() => now);
    vi.spyOn(HTMLMediaElement.prototype, 'currentTime', 'set').mockImplementation((seconds: number) => {
      now = seconds;
    });
    mount(fixture);
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('follows the film from its first frame: the opening shot has no chapter, only its own card', () => {
    expect(host().hasAttribute('data-live')).toBe(true);
    expect(chipsOn()).toEqual([]);
    expect(cardsOn()).toEqual(['card-title']);
  });

  it('marks the chapter on screen: its chip is current and its card shows', () => {
    at(5);
    expect(chipsOn()).toEqual(['chip-0']);
    expect(chip(0).getAttribute('aria-current')).toBe('true');
    expect(chip(1).hasAttribute('aria-current')).toBe(false);
    expect(cardsOn()).toEqual(['card-0']);
    at(12);
    expect(chipsOn()).toEqual(['chip-1']);
    expect(chip(0).hasAttribute('aria-current')).toBe(false);
    expect(cardsOn()).toEqual(['card-1']);
    // The film loops: back on the opening shot, no chapter is current.
    at(0.5);
    expect(chipsOn()).toEqual([]);
    expect(cardsOn()).toEqual(['card-title']);
  });

  it('has one button that pauses the film and plays it again, and names what a press will do', () => {
    // The film has not started: the button offers to play it.
    expect(host().hasAttribute('data-playing')).toBe(false);
    expect(toggle().getAttribute('aria-label')).toBe('Play the film');
    toggle().click();
    expect(play).toHaveBeenCalledTimes(1);
    playing(true);
    expect(host().hasAttribute('data-playing')).toBe(true);
    expect(toggle().getAttribute('aria-label')).toBe('Pause the film');
    toggle().click();
    expect(pause).toHaveBeenCalledTimes(1);
    playing(false);
    expect(host().hasAttribute('data-playing')).toBe(false);
    expect(toggle().getAttribute('aria-label')).toBe('Play the film');
  });

  it('follows a film that something else started or stopped (it came on screen, the visitor clicked it)', () => {
    playing(true);
    expect(toggle().getAttribute('aria-label')).toBe('Pause the film');
    playing(false);
    expect(toggle().getAttribute('aria-label')).toBe('Play the film');
    expect(queued).toEqual([]);
  });

  it('jumps to a chapter and plays it when its chip is clicked', () => {
    chip(1).click();
    expect(now).toBeGreaterThanOrEqual(9.7);
    expect(now).toBeLessThan(10);
    expect(play).toHaveBeenCalledTimes(1);
    // The bar shows the jump at once, before the film reports its new time.
    expect(chipsOn()).toEqual(['chip-1']);
    expect(cardsOn()).toEqual(['card-1']);
  });

  it('counts a chapter the visitor picked', () => {
    at(5);
    expect(queued).toEqual([]);
    chip(1).click();
    expect(queued).toEqual([['Hero view', { view: 'Verify' }]]);
  });

  it('leaves the page as it ships when there is no film or no chapters', () => {
    mount('<film-chapters><ul><li id="card-title" data-chapter="-1">See it work.</li></ul></film-chapters>');
    expect(host().hasAttribute('data-live')).toBe(false);
    expect(document.getElementById('card-title')!.classList.contains('is-on')).toBe(false);
  });
});
