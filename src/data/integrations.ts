import type { ImageMetadata } from 'astro';
import sevenShifts from '../assets/integrations/7shifts.svg';
import adp from '../assets/integrations/adp.svg';
import doordash from '../assets/integrations/doordash.svg';
import grubhub from '../assets/integrations/grubhub.svg';
import lightspeed from '../assets/integrations/lightspeed.svg';
import marketman from '../assets/integrations/marketman.svg';
import ncrVoyix from '../assets/integrations/ncr-voyix.svg';
import oracle from '../assets/integrations/oracle.svg';
import par from '../assets/integrations/par.svg';
import restaurant365 from '../assets/integrations/restaurant365.svg';
import revel from '../assets/integrations/revel.svg';
import slack from '../assets/integrations/slack.svg';
import square from '../assets/integrations/square.svg';
import telegram from '../assets/integrations/telegram.svg';
import toast from '../assets/integrations/toast.svg';
import uberEats from '../assets/integrations/uber-eats.svg';
import ukg from '../assets/integrations/ukg.svg';
import whatsapp from '../assets/integrations/whatsapp.svg';

/**
 * The systems a chain already runs: registers, delivery apps, HR, inventory and team chat. The home page
 * shows them as logo tiles on a tilted plane (components/home/Integrations.astro), in this order, six to a
 * row on a desktop. Short names stand in the far row, the long wordmarks in the middle one, where the plane
 * draws them larger.
 *
 * Every logo is the vendor's own artwork in its own colours, saved as it is published (sources: the brain
 * folder 00_INBOX/2026-11-24-integrations-section). Nothing is redrawn. A logo's colours live in its file, so
 * no component writes a brand colour.
 */
export interface Tool {
  name: string;
  logo: ImageMetadata;
  /** Drawn height in px on a 100px tile, set by eye so the names read at one size. Wide logos are held by the tile's width. */
  height: number;
}

export const TOOLS: Tool[] = [
  { name: 'Toast', logo: toast, height: 28 },
  { name: 'Square', logo: square, height: 28 },
  { name: 'PAR', logo: par, height: 38 },
  { name: '7shifts', logo: sevenShifts, height: 30 },
  { name: 'Slack', logo: slack, height: 30 },
  { name: 'UKG', logo: ukg, height: 36 },

  { name: 'DoorDash', logo: doordash, height: 16 },
  { name: 'Uber Eats', logo: uberEats, height: 20 },
  { name: 'Oracle', logo: oracle, height: 16 },
  { name: 'NCR Voyix', logo: ncrVoyix, height: 17 },
  { name: 'Restaurant365', logo: restaurant365, height: 13 },
  { name: 'Grubhub', logo: grubhub, height: 25 },

  { name: 'Revel', logo: revel, height: 44 },
  { name: 'WhatsApp', logo: whatsapp, height: 48 },
  { name: 'ADP', logo: adp, height: 64 },
  { name: 'MarketMan', logo: marketman, height: 26 },
  { name: 'Telegram', logo: telegram, height: 48 },
  { name: 'Lightspeed', logo: lightspeed, height: 28 },
];
