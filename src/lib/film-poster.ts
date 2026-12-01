import { getImage } from 'astro:assets';
import clipFilm from '../assets/images/clip-film-stage.jpg';

/**
 * The hero film's poster: the largest thing on the home page's first screen. The player (HeroMedia) and the
 * page's preload line (index.astro) both take it from here, so they name the same file.
 */
export const filmPoster = () => getImage({ src: clipFilm, width: 1280, format: 'webp' });
