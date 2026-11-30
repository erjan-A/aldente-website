/** One chapter of a film: the stretch of it, in seconds, that a chip of the chapter bar stands for. */
export interface Chapter {
  from: number;
  until: number;
}

/**
 * The chapter playing at second `t`, as its index. -1 on a shot that belongs to no chapter (the film's
 * opening and closing shots). A second two chapters share belongs to the one that starts there.
 */
export function chapterAt(chapters: readonly Chapter[], t: number): number {
  return chapters.findIndex((chapter) => t >= chapter.from && t < chapter.until);
}
