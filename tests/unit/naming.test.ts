import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRODUCTS } from '../../src/data/products';

const ROOT = join(import.meta.dirname, '../..');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/**
 * The lineup of 2026-11-25: the product is Aldo, with two functions, Search and Playbooks. "Aldente Playbooks"
 * was its name before; the owner asked on 2026-11-30 to rename it on the inner pages too.
 */
describe('product names', () => {
  it('call the product Aldo: no page, component, data file or script says "Aldente Playbooks"', () => {
    const named = walk(join(ROOT, 'src'))
      .filter((path) => /\.(astro|ts)$/.test(path) && !path.endsWith('.test.ts'))
      .filter((path) => readFileSync(path, 'utf8').includes('Aldente Playbooks'))
      .map((path) => relative(ROOT, path));
    expect(named).toEqual([]);
    expect(PRODUCTS.playbooks.name).toBe('Aldo');
  });

  it('name all five products wherever the terms and the privacy policy list the services', () => {
    // Owner, 2026-11-30: Aldente MCP/API joins the legal pages' lists.
    for (const page of ['src/pages/terms.astro', 'src/pages/privacy.astro']) {
      const text = readFileSync(join(ROOT, page), 'utf8');
      const lists = text.match(/Aldente Verify, Aldente Dispute, Aldente Tab[^.<"]*/g) ?? [];
      expect(lists.length, page).toBeGreaterThanOrEqual(4);
      for (const list of lists) expect(list, page).toMatch(/^Aldente Verify, Aldente Dispute, Aldente Tab, Aldo (and|or) Aldente MCP\/API/);
    }
    expect(readFileSync(join(ROOT, 'src/pages/terms.astro'), 'utf8')).toContain('“Aldente Tab”, “Aldente MCP/API” and our logos');
  });

  it('keep "Playbooks" as the name of what Aldo runs, and "Aldo Playbooks" among our marks', () => {
    const terms = readFileSync(join(ROOT, 'src/pages/terms.astro'), 'utf8');
    expect(terms).toContain('“Aldo”, “Aldo Playbooks”');
    expect(terms).not.toContain('“Aldente Playbooks”');
  });
});
