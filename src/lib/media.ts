import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The clips the pages play, by name: the files of public/media, and no other (media.test.ts). A clip a
 * page stops playing leaves this list and the folder.
 */
export const CLIPS = ['film-stage', 'tab', 'verify', 'dispute', 'aldo-chat', 'mcp-api', 'mcp-api-tall', 'dinesday-intro'] as const;
export type ClipName = (typeof CLIPS)[number];

const versions = new Map<ClipName, string>();

/**
 * A clip's address, with a version made from the file's bytes: /media/tab.mp4?v=1a2b3c4d. A changed clip gets
 * a new address, so the host can tell browsers to keep a clip for a year (firebase.json, deploy/nginx) and a
 * visitor who comes back does not ask for it again. The path stays /media/<name>.mp4: the clip worker
 * (public/clip-sw.js) and the host's rules go by the path. Runs at build time only.
 */
export function clip(name: ClipName): string {
  let version = versions.get(name);
  if (!version) {
    version = createHash('sha256').update(readFileSync(join(process.cwd(), 'public', 'media', `${name}.mp4`))).digest('hex').slice(0, 8);
    versions.set(name, version);
  }
  return `/media/${name}.mp4?v=${version}`;
}
