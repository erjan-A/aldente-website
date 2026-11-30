import { PRODUCTS } from './products';
import { LINKS } from './site';

export interface Plan {
  id: 'tab' | 'verification' | 'aldo' | 'api' | 'enterprise';
  name: string;
  summary: string;
  /** `quiet`: an action that is not a booking, drawn as the dark button. */
  cta: { label: string; href: string; quiet?: boolean };
  features: string[];
  featured?: boolean;
  /** Shares the last row of the grid with the other wide plan: it is not one product for one chain. */
  wide?: boolean;
}

/**
 * The plans follow the lineup of 2026-11-25, in the products' order: Aldente Tab, Aldente Verify with Aldente
 * Dispute, Aldo (Search and Playbooks), Aldente MCP/API, then Enterprise for every product. Names come from the
 * product list. The page states no price; MCP/API also states no price unit.
 */
export const PLANS: Plan[] = [
  {
    id: 'tab',
    name: PRODUCTS.tab.name,
    summary: 'For build-your-own lines: orders rung up while staff build them.',
    cta: { label: 'Book a live demo', href: `${LINKS.demo}?plan=tab` },
    features: [
      'No keying at the register',
      'Each item added as staff build the order',
      'Ingredient box tracking',
      'Works with any POS',
      'Works with the cameras you have',
    ],
  },
  {
    id: 'verification',
    name: `${PRODUCTS.verify.name} + ${PRODUCTS.dispute.short}`,
    summary: 'For delivery and drive-thru accuracy, and evidence for every refund claim.',
    cta: { label: 'Book a live demo', href: `${LINKS.demo}?plan=verification` },
    features: [
      'Verification tablet and camera included',
      'Item and quantity checks against your POS',
      'Photo and clip for every order',
      'Aldente Dispute: an evidence pack for every delivery refund claim',
      'Accuracy dashboard by location',
    ],
    featured: true,
  },
  {
    id: 'aldo',
    name: PRODUCTS.playbooks.name,
    summary: 'For seeing what happens inside every location, and acting on it in Slack.',
    // "starter" is the demo page's older name for the Slack side of this product.
    cta: { label: 'Book a live demo', href: `${LINKS.demo}?plan=starter` },
    features: [
      'Works with the IP cameras you already have',
      'Search: ask about any camera, any shift',
      'Playbooks that alert the right person',
      'Traffic, occupancy, queues and tables by hour',
      'Heatmaps and leaderboards across locations',
    ],
  },
  {
    id: 'api',
    name: PRODUCTS.api.name,
    summary: 'What the cameras see, for your product and your AI agents.',
    cta: { label: 'Get MCP/API access', href: `${LINKS.demo}?utm_medium=partner`, quiet: true },
    features: [
      'Events and answers from the cameras',
      'Webhooks, an API and an MCP server',
      'For POS, ordering, kiosk and delivery platforms',
      'For AI agents such as Claude',
    ],
    wide: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    summary: 'For chains with 50+ locations.',
    cta: { label: 'Talk to us', href: `${LINKS.demo}?plan=enterprise` },
    features: [
      'Every product across every location',
      'Custom integrations and SSO',
      'Security review and questionnaire support',
      'Dedicated success manager and SLA',
      'Rollout support across regions',
    ],
    wide: true,
  },
];

export const PRICING_FAQ: { q: string; a: string }[] = [
  { q: 'What counts as a location?', a: 'One restaurant with its own cameras and POS.' },
  {
    q: 'What’s a Playbook?',
    a: 'A saved task Aldo runs on a schedule or when something happens.',
  },
  {
    q: 'Do I need new cameras?',
    a: 'Not for Aldo: it works with most IP cameras. Aldente Tab needs a camera above the line and works with the ones you have. Aldente Verify includes a tablet with a camera for the packing station.',
  },
  {
    q: 'How long does setup take?',
    a: 'Most locations are live within 2–3 weeks.',
  },
  { q: 'Can we start with one location?', a: 'Yes. Many chains start with one or two locations and roll out after the first results.' },
  {
    q: 'What happens to our footage and records?',
    a: 'Your footage and records stay in your account. They are encrypted at rest and in transit.',
  },
  { q: 'Is there a contract?', a: 'Plans are monthly per location. Enterprise plans can be annual.' },
];
