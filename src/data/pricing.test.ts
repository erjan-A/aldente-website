import { describe, expect, it } from 'vitest';
import { PLANS, PRICING_FAQ } from './pricing';
import { PRODUCTS } from './products';

const copy = (plan: (typeof PLANS)[number]) => [plan.name, plan.summary, plan.cta.label, ...plan.features].join(' ');

describe('pricing plans', () => {
  it('follow the lineup: Tab, Verify with Dispute, Aldo, MCP/API, then Enterprise', () => {
    expect(PLANS.map((plan) => plan.id)).toEqual(['tab', 'verification', 'aldo', 'api', 'enterprise']);
  });

  it('take their names from the product list, so a rename reaches the plans', () => {
    expect(PLANS.slice(0, 4).map((plan) => plan.name)).toEqual([
      PRODUCTS.tab.name,
      `${PRODUCTS.verify.name} + ${PRODUCTS.dispute.short}`,
      PRODUCTS.playbooks.name,
      PRODUCTS.api.name,
    ]);
  });

  it('feature one plan, and keep each list to five lines at most', () => {
    expect(PLANS.filter((plan) => plan.featured).map((plan) => plan.id)).toEqual(['verification']);
    for (const plan of PLANS) {
      expect(plan.features.length, plan.id).toBeGreaterThanOrEqual(4);
      expect(plan.features.length, plan.id).toBeLessThanOrEqual(5);
    }
  });

  it('state no price, and no price unit for MCP/API (FACTS has none)', () => {
    for (const plan of PLANS) expect(copy(plan), plan.id).not.toMatch(/\$\d|per (location|store|event|call)|free\b/i);
  });

  it('no longer name the retired Aldente Playbooks, or say that Aldo comes with another plan', () => {
    const all = [...PLANS.map(copy), ...PRICING_FAQ.flatMap((item) => [item.q, item.a])].join(' ');
    expect(all).not.toMatch(/Aldente Playbooks|Aldente Vision/);
    expect(all).not.toMatch(/Aldo[^.]*\b(included|comes with)\b/i);
  });

  it('answer the camera question for each product that reads cameras', () => {
    const cameras = PRICING_FAQ.find((item) => item.q === 'Do I need new cameras?')!.a;
    for (const name of ['Aldo', 'Aldente Tab', 'Aldente Verify']) expect(cameras, name).toContain(name);
  });
});
