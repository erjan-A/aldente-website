/**
 * The home hero's film, chapter by chapter: the name in the bar and when the chapter runs.
 * The times are the scenes of `aldo-clip/film.html` (SCENES there), in seconds: change both together.
 * The film opens and closes on the camera wall, which belongs to no chapter.
 */
export interface FilmChapter {
  id: string;
  /** Which set of the bar it stands in: an index into FILM_SETS. */
  set: number;
  /** The chip in the bar. */
  name: string;
  from: number;
  until: number;
}

export const FILM_SETS = ['Every order', 'Every shift'] as const;

export const FILM_CHAPTERS: FilmChapter[] = [
  { id: 'tab', set: 0, name: 'Tab', from: 3.2, until: 9.7 },
  { id: 'verify', set: 0, name: 'Verify', from: 9.7, until: 16.2 },
  { id: 'dispute', set: 0, name: 'Dispute', from: 16.2, until: 21.9 },
  { id: 'search', set: 1, name: 'Search', from: 21.9, until: 27.7 },
  { id: 'playbooks', set: 1, name: 'Playbooks', from: 27.7, until: 34.7 },
];
