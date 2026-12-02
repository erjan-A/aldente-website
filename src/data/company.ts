import type { ImageMetadata } from 'astro';
import boothInterview from '../assets/images/about/booth-interview.jpg';
import boxUnderCamera from '../assets/images/about/box-under-camera.jpg';
import capFitting from '../assets/images/about/cap-fitting.jpg';
import conferenceTalk from '../assets/images/about/conference-talk.jpg';
import setupDay from '../assets/images/about/setup-day.jpg';
import setupNight from '../assets/images/about/setup-night.jpg';
import teamCover from '../assets/images/about/team-cover.jpg';
import trayScreen from '../assets/images/about/tray-screen.jpg';

/** One print in a pile of photos (components/site/PhotoPile.astro). */
export interface PilePhoto {
  src: ImageMetadata;
  /** What the photo shows. Each print has its own words: there are no captions. */
  alt: string;
  /** The print's left edge, in % of the pile's width. */
  x: number;
  /** The print's top edge, in % of the pile's height. */
  y: number;
  /** The print's width, in % of the pile's width. `x + w` stays at or under 100. */
  w: number;
  /** The print's turn in degrees, 9 at most to either side. */
  turn: number;
}

// The About page's hero: the eight photos the owner picked on 2026-12-02 (tests of the camera set-up over a
// counter, a conference, a stand, a kitchen, the product's own view, and a press cover of the team). The order
// is the pile's order: the last print lies on top. Files are whole photos, not crops, and carry no camera or
// location data. The words name no person and no customer.
export const ABOUT_PHOTOS: PilePhoto[] = [
  { src: conferenceTalk, alt: 'A talk between sessions in the hall of an industry conference: a man in a grey blazer speaks with two guests.', x: 1, y: 1, w: 26, turn: -6 },
  { src: setupNight, alt: 'An evening test in a kitchen: one person lifts a phone on a pole over trays of food on the counter, another wears a cap with a camera on it.', x: 27, y: 0, w: 46, turn: 3 },
  { src: setupDay, alt: 'The same test by day: one person sets a camera on a tripod over the counter, the other stands by in the cap with the camera.', x: 72, y: 3, w: 27, turn: 6 },
  { src: teamCover, alt: 'Three of the team stand in front of large white letters that read ALDENTE AI.', x: 3, y: 31, w: 54, turn: -3 },
  { src: boothInterview, alt: 'A television crew films an interview at the Aldente AI stand at a conference.', x: 1, y: 66, w: 26, turn: 5 },
  { src: trayScreen, alt: 'The product’s view from above a serving line: each tray of food carries a label with its name and how full it is.', x: 54, y: 73, w: 44, turn: 2 },
  { src: boxUnderCamera, alt: 'A team member in a hairnet holds a box of sushi rolls under a camera arm. The laptop on the counter shows the camera’s view.', x: 26, y: 62, w: 32, turn: -5 },
  { src: capFitting, alt: 'A person in a green T-shirt puts on a cap with a small camera fixed to its peak, with both hands, at a kitchen counter.', x: 60, y: 32, w: 32, turn: 4 },
];
