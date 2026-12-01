import { ANALYTICS, APOLLO } from '../data/analytics';
import { shouldLoad } from '../lib/analytics';

/** Apollo's install snippet as a module (the CSP allows no inline scripts). Runs on the production hosts only. */
declare global {
  interface Window {
    apolloTracker?: { loaded: boolean };
    trackingFunctions?: { onLoad: (options: { appId: string }) => void };
  }
}

/** Adds Apollo's tracker script, as Apollo's snippet does (a random query string, then onLoad with the app ID). Returns whether it did. */
export function loadApolloTracker(hostname = location.hostname): boolean {
  if (window.apolloTracker || !shouldLoad(hostname, ANALYTICS.hosts)) return false;
  window.apolloTracker = { loaded: true };
  const script = document.createElement('script');
  script.src = `${APOLLO.script}?nocache=${Math.random().toString(36).substring(7)}`;
  script.async = true;
  script.defer = true;
  script.onload = () => window.trackingFunctions?.onLoad({ appId: APOLLO.appId });
  document.head.append(script);
  return true;
}

loadApolloTracker();
