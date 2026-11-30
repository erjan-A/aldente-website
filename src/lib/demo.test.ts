import { describe, expect, it } from 'vitest';
import { DEMO_PLANS, demoIntent, isDemoPlan, keepNames, titleParts } from './demo';

const ALL = ['', ...DEMO_PLANS];

describe('demoIntent', () => {
  it('defaults to a general demo, naming Aldente: first-time visitors don’t know Aldo yet', () => {
    expect(demoIntent('')).toEqual({
      plan: '',
      title: 'See Aldente on your restaurants.',
      muted: 'on your restaurants.',
      lead: expect.stringContaining('30 minutes'),
    });
  });

  it('names Aldo only for visitors who came for Aldo, under either of its two older plan names', () => {
    const forAldo = ['starter', 'vision'];
    for (const plan of ALL.filter((p) => !forAldo.includes(p))) {
      const { title, lead } = demoIntent(plan ? `?plan=${plan}` : '');
      expect(`${title} ${lead}`).not.toMatch(/\bAldo\b/);
    }
    for (const plan of forAldo) expect(demoIntent(`?plan=${plan}`).title, plan).toMatch(/^See Aldo /);
  });

  it('knows the plans the site links to', () => {
    expect(DEMO_PLANS).toEqual(['tab', 'starter', 'vision', 'verification', 'enterprise']);
    for (const plan of DEMO_PLANS) expect(demoIntent(`?plan=${plan}`).plan).toBe(plan);
    expect(isDemoPlan('vision')).toBe(true);
    expect(isDemoPlan('')).toBe(false);
    expect(isDemoPlan(null)).toBe(false);
  });

  it('opens the Aldo demo from both of its older plan names', () => {
    const slack = demoIntent('?plan=starter');
    expect(slack.plan).toBe('starter');
    expect(slack.title).toBe('See Aldo in your Slack.');
    expect(slack.lead).toBe('30 minutes. We show Aldo in Slack with questions like yours, and how a first Playbook is set up.');
    expect(demoIntent('?plan=vision').title).toBe('See Aldo on your cameras.');
  });

  it('opens the Aldente Tab demo for a visitor from the Tab plan', () => {
    const tab = demoIntent('?plan=tab');
    expect(tab.plan).toBe('tab');
    expect(tab.title).toBe('See Aldente Tab on your line.');
    expect(titleParts(tab)).toEqual({ claim: 'See Aldente Tab', muted: 'on your line.' });
    expect(tab.lead).toBe('30 minutes on how Aldente Tab rings up each order while staff build it, and how it tracks the ingredient boxes.');
  });

  it('no longer names the retired Aldente Vision', () => {
    for (const plan of ALL) {
      const { title, lead } = demoIntent(`?plan=${plan}`);
      expect(`${title} ${lead}`, plan).not.toMatch(/Aldente Vision/);
    }
  });

  it('promises only what a 30-minute intro call can show', () => {
    for (const plan of ALL) {
      const { lead } = demoIntent(`?plan=${plan}`);
      expect(lead, plan).not.toMatch(/trained on|sample of your menu|your own (camera|menu)/i);
    }
  });

  it('uses the exact product names ("Aldente" alone is the company)', () => {
    for (const plan of ALL) {
      const { title, lead } = demoIntent(`?plan=${plan}`);
      for (const text of [title, lead]) expect(text, plan).not.toMatch(/\bVerify\b(?<!Aldente Verify)|\bTab\b(?<!Aldente Tab)|Aldente (?!Verify|Dispute|Tab)[A-Z]/);
    }
  });

  it('never mentions a price', () => {
    for (const plan of ALL) {
      const { lead } = demoIntent(`?plan=${plan}`);
      expect(lead).not.toMatch(/\$\d|free/i);
    }
  });

  it('ignores plans it does not know, including retired ones', () => {
    for (const plan of ['rockets', 'quote', 'bundle', 'pro', 'constructor', 'toString']) {
      expect(demoIntent(`?plan=${plan}`).plan).toBe('');
    }
  });

  it('keeps product names on one line', () => {
    expect(keepNames('Aldente Verify or Aldo.')).toBe('Aldente\u00a0Verify or Aldo.');
    expect(keepNames('See Aldo on your restaurants.')).toBe('See Aldo on your restaurants.');
  });

  it('splits every heading into a claim and a muted ending, as on every page hero', () => {
    for (const plan of ALL) {
      const intent = demoIntent(`?plan=${plan}`);
      const { claim, muted } = titleParts(intent);
      expect(muted, plan).not.toBe('');
      expect(`${claim} ${muted}`, plan).toBe(intent.title);
    }
    expect(titleParts(demoIntent('?plan=vision'))).toEqual({ claim: 'See Aldo', muted: 'on your cameras.' });
  });

  it('keeps the whole heading as the claim when the muted part does not end it', () => {
    expect(titleParts({ title: 'Talk to us.', muted: 'elsewhere.' })).toEqual({ claim: 'Talk to us.', muted: '' });
    expect(titleParts({ title: 'Talk to us.', muted: '' })).toEqual({ claim: 'Talk to us.', muted: '' });
  });
});
