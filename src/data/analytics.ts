/**
 * Cookieless visit counting with Umami Cloud: no cookies, nothing written to the browser, no personal
 * data, an anonymous visit ID instead. The script loads on the production hosts only, so local
 * development, previews and the shared artifact send nothing.
 */
export const ANALYTICS = {
  domain: 'aldenteai.com',
  script: 'https://cloud.umami.is/script.js',
  /** Where the script sends visits and events. Set on the script tag, so it always matches the CSP's connect-src. */
  endpoint: 'https://gateway.umami.is',
  /** The site in Umami Cloud. Not a secret: it appears in every page. */
  websiteId: 'd299bc9e-64f9-4a33-89c8-70683b9e3de7',
  hosts: ['aldenteai.com', 'www.aldenteai.com'],
} as const;

/**
 * Apollo.io website visitor tracking (see src/scripts/apollo-tracker.ts): recognises the companies that visit, for sales. The
 * script stores an anonymous ID in the browser's local storage and sets no cookies itself; the host that serves it sets
 * Cloudflare's bot cookie (__cf_bm, on apollo.io, 30 minutes). The app ID is not a secret: it appears in every page.
 *
 * Company level only (owner's decision, 2026-12-01). When Apollo turns person-level tracking on for a tracker, its script also
 * asks for LiveIntent's identity script (d-code.liadm.com), which sets cookies and matches the visitor to an email hash. The CSP
 * does not list that host, so the browser refuses it. Before listing it, say so in the cookie policy and the privacy policy.
 */
export const APOLLO = {
  appId: '6af768cd8d2edd00206d9c44',
  script: 'https://assets.apollo.io/micro/website-tracker/tracker.iife.js',
} as const;

/**
 * LinkedIn Insight Tag (see src/scripts/linkedin-insight.ts): ad measurement, loaded for every visitor who has
 * not rejected marketing cookies. The conversion is "demo booked". None of these are secrets: they appear in every page.
 */
export const LINKEDIN = {
  partnerId: '10055058',
  script: 'https://snap.licdn.com/li.lms-analytics/insight.min.js',
  conversionId: 32303322,
} as const;

/** Funnel events, as they appear in Umami (Events; usable as steps in Goals and Funnels). */
export const EVENTS = {
  /** A click on any link to /demo or #schedule. Props: label, section, path, plan. */
  cta: 'CTA click',
  /** The demo page opened. Props: plan. */
  demoView: 'Demo view',
  /** The visitor picked a day and time in Calendly's scheduler (before confirming). Props: plan. */
  timeSelected: 'Time selected',
  /** Calendly reported a booking. Props: plan. */
  booked: 'Demo booked',
  /** A click on a product in the home page's contents list. Props: label, path. */
  tocClick: 'TOC click',
  /** The visitor switched the home hero's view. Props: view. */
  heroView: 'Hero view',
  /** The longer product clip was opened ("Watch it work"). Props: path. */
  videoPlay: 'Video play',
  /** The entry popup opened (src/data/popup.ts). Props: id, path. */
  popupView: 'Popup view',
  /** A click through from the entry popup: its button or its clip. Props: id, path. */
  popupClick: 'Popup click',
} as const;
