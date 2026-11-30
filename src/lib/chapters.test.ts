import { describe, expect, it } from 'vitest';
import { chapterAt } from './chapters';

const film = [
  { from: 3.2, until: 9.7 },
  { from: 9.7, until: 16.2 },
];

describe('chapterAt', () => {
  it('names the chapter that is playing', () => {
    expect(chapterAt(film, 5)).toBe(0);
    expect(chapterAt(film, 12)).toBe(1);
  });

  it('is -1 on the shots between chapters: before the first and after the last', () => {
    expect(chapterAt(film, 0)).toBe(-1);
    expect(chapterAt(film, 16.2)).toBe(-1);
    expect(chapterAt([], 5)).toBe(-1);
  });

  it('gives the second two chapters share to the one that starts there', () => {
    expect(chapterAt(film, 9.7)).toBe(1);
    expect(chapterAt(film, 3.2)).toBe(0);
  });
});
