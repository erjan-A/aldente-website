import { chapterAt, type Chapter } from '../lib/chapters';
import { track } from './analytics';
import { define } from './define';

/**
 * A film with a chapter bar (the home hero). It wraps one <video>, a bar of buttons and the cards that go
 * with the footage:
 *   - a button with data-from and data-until (seconds) is a chapter. A click jumps the film to it and plays;
 *   - an element with data-chapter="2" belongs to the third chapter (its card);
 *     data-chapter="-1" belongs to the shots outside every chapter (the film's opening and closing);
 *   - a button with data-toggle pauses the film and plays it again. Its aria-label says what a press will
 *     do, from its data-label-pause and data-label-play.
 * While the film plays, the chapter on screen has "is-on" on its button and on its elements, and the button
 * carries aria-current. The host carries data-live while the script follows the film, so the styles know
 * which card to show, and data-playing while the film runs, so the toggle can show the right sign.
 * With data-track, a chapter the visitor picks is counted under that event name.
 *
 * It does not start or stop the film by itself: <loop-video> around the video does that when the film
 * comes on screen and leaves it. Without this script the page stays as it ships: the film with its controls.
 */
export class FilmChapters extends HTMLElement {
  private video: HTMLVideoElement | null = null;
  private chips: HTMLButtonElement[] = [];
  private cards: HTMLElement[] = [];
  private toggle: HTMLButtonElement | null = null;
  private chapters: Chapter[] = [];
  private current: number | undefined;

  connectedCallback(): void {
    this.video = this.querySelector('video');
    this.chips = [...this.querySelectorAll<HTMLButtonElement>('button[data-from]')];
    if (!this.video || this.chips.length === 0) return;
    this.cards = [...this.querySelectorAll<HTMLElement>('[data-chapter]')];
    this.toggle = this.querySelector<HTMLButtonElement>('button[data-toggle]');
    this.chapters = this.chips.map((chip) => ({ from: Number(chip.dataset.from), until: Number(chip.dataset.until) }));
    this.addEventListener('click', this.onClick);
    this.video.addEventListener('timeupdate', this.sync);
    this.video.addEventListener('seeked', this.sync);
    this.video.addEventListener('play', this.reflect);
    this.video.addEventListener('pause', this.reflect);
    this.dataset.live = '';
    this.sync();
    this.reflect();
  }

  disconnectedCallback(): void {
    this.removeEventListener('click', this.onClick);
    this.video?.removeEventListener('timeupdate', this.sync);
    this.video?.removeEventListener('seeked', this.sync);
    this.video?.removeEventListener('play', this.reflect);
    this.video?.removeEventListener('pause', this.reflect);
  }

  /** Puts the bar and the cards in step with the film's clock. */
  private sync = (): void => {
    const now = chapterAt(this.chapters, this.video?.currentTime || 0);
    if (now === this.current) return;
    this.current = now;
    this.chips.forEach((chip, i) => {
      chip.classList.toggle('is-on', i === now);
      if (i === now) chip.setAttribute('aria-current', 'true');
      else chip.removeAttribute('aria-current');
    });
    for (const card of this.cards) card.classList.toggle('is-on', Number(card.dataset.chapter) === now);
  };

  /** Shows whether the film runs, whoever started or stopped it. */
  private reflect = (): void => {
    const playing = !(this.video?.paused ?? true);
    this.toggleAttribute('data-playing', playing);
    const label = playing ? this.toggle?.dataset.labelPause : this.toggle?.dataset.labelPlay;
    if (this.toggle && label) this.toggle.setAttribute('aria-label', label);
  };

  private onClick = (event: Event): void => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!button || !this.video) return;
    if (button === this.toggle) {
      if (this.video.paused) void this.video.play()?.catch?.(() => {});
      else this.video.pause();
      return;
    }
    const index = this.chips.indexOf(button);
    const chapter = this.chapters[index];
    if (!chapter) return;
    const picked = index !== this.current;
    // A moment inside the chapter, so the frame that shows is its own and not the last of the one before.
    this.video.currentTime = chapter.from + 0.05;
    void this.video.play()?.catch?.(() => {});
    this.sync();
    if (picked && this.dataset.track) track(this.dataset.track, { view: button.textContent?.trim() ?? '' });
  };
}

define('film-chapters', FilmChapters);
