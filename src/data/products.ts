import type { IconName } from '../components/ui/Icon.astro';

export type ProductId = 'verify' | 'dispute' | 'tab' | 'playbooks' | 'api';

export interface Product {
  /** Exact product name: "Aldente Tab", "Aldente Verify", "Aldente Dispute", "Aldo", "Aldente MCP/API". */
  name: string;
  /** The short name for tight places (the home page's contents list). */
  short: string;
  /** What it is, in two or three words. */
  does: string;
  /** One line for menus and product choosers. */
  note: string;
  href: string;
  /** Lucide icon. */
  icon: IconName;
}

/**
 * The five products. Names come from here, so nav, pills, pricing and copy stay in step.
 * The lineup of 2026-11-25 has three sets: every order (Aldente Tab, Aldente Verify, Aldente Dispute), Aldo
 * (Search and Playbooks) and Aldente MCP/API. Aldo's id stays 'playbooks' from the time the product was named
 * Aldente Playbooks; the inner pages still use that name.
 */
export const PRODUCTS: Record<ProductId, Product> = {
  verify: {
    name: 'Aldente Verify',
    short: 'Verify',
    does: 'Order check',
    note: 'Every order checked at the packing station',
    href: '/order-verification',
    icon: 'check-check',
  },
  dispute: {
    name: 'Aldente Dispute',
    short: 'Dispute',
    does: 'Refund evidence',
    note: 'An evidence pack for every refund claim',
    href: '/order-verification#dispute',
    icon: 'shield-check',
  },
  tab: {
    name: 'Aldente Tab',
    short: 'Tab',
    does: 'Line ring-up',
    note: 'Orders rung up while staff build them',
    href: '/tab',
    icon: 'list-plus',
  },
  // v2 prototype: the product is Aldo, with two functions, Search and Playbooks. The id stays 'playbooks'.
  playbooks: {
    name: 'Aldo',
    short: 'Aldo',
    does: 'Search and Playbooks',
    note: 'Ask about any store, or set a task for every shift',
    href: '/playbooks',
    icon: 'message-square',
  },
  // v2 prototype: the developer product, an API and an MCP server. Cameras in, data out to the customer's
  // software and AI agents.
  api: {
    name: 'Aldente MCP/API',
    short: 'MCP/API',
    does: 'Data for your software and AI agents',
    note: 'What the cameras see, for your product and your AI agents',
    href: '/#mcp-api',
    icon: 'plug',
  },
};

/**
 * Display order wherever the products appear: Aldente Tab, the newest, leads (set 2026-11-17), then the two at
 * the packing station, then the one in Slack. The hero lines and clips, the product tour, the results, the menu
 * and the footer all read this list.
 */
export const PRODUCT_IDS: readonly ProductId[] = ['tab', 'verify', 'dispute', 'playbooks', 'api'];

/** `items` in the products' display order. */
export function inProductOrder<T>(items: readonly T[], id: (item: T) => ProductId): T[] {
  return [...items].sort((a, b) => PRODUCT_IDS.indexOf(id(a)) - PRODUCT_IDS.indexOf(id(b)));
}
