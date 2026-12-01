// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { APOLLO } from '../data/analytics';
import { loadApolloTracker } from './apollo-tracker';

describe('Apollo website visitor tracking', () => {
  it('loads the team’s tracker on the production site only, and only once', () => {
    const scripts = () => [...document.querySelectorAll<HTMLScriptElement>('script')].filter((s) => s.src.startsWith(`${APOLLO.script}?nocache=`));
    expect(APOLLO.script).toBe('https://assets.apollo.io/micro/website-tracker/tracker.iife.js');
    expect(loadApolloTracker('localhost')).toBe(false);
    expect(scripts()).toHaveLength(0);
    expect(loadApolloTracker('aldenteai.com')).toBe(true);
    expect(loadApolloTracker('www.aldenteai.com')).toBe(false);
    expect(scripts()).toHaveLength(1);
  });

  it('starts the tracker with the team’s app ID when its script has loaded', () => {
    const onLoad = vi.fn();
    window.trackingFunctions = { onLoad };
    const script = [...document.querySelectorAll<HTMLScriptElement>('script')].find((s) => s.src.startsWith(APOLLO.script))!;
    script.onload?.(new Event('load'));
    expect(onLoad).toHaveBeenCalledWith({ appId: '6af768cd8d2edd00206d9c44' });
  });
});
