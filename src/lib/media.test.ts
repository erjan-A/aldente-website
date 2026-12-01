import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLIPS, clip } from './media';

describe('clips', () => {
  it('gives a clip an address with a version made from its bytes, so a host can keep it for a year', () => {
    for (const name of CLIPS) {
      const version = createHash('sha256').update(readFileSync(`public/media/${name}.mp4`)).digest('hex').slice(0, 8);
      expect(clip(name)).toBe(`/media/${name}.mp4?v=${version}`);
    }
  });

  it('ships the clips the pages play and no other', () => {
    const shipped = readdirSync('public/media').filter((file) => file.endsWith('.mp4'));
    expect(shipped.sort()).toEqual(CLIPS.map((name) => `${name}.mp4`).sort());
  });
});
