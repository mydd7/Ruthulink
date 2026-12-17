import type { IconName } from '@rythulink/ui';
import type { Product } from '@rythulink/api';

// v3: bespoke SVG product art lives in @rythulink/ui (ProductArt); here we
// only map categories to icons and derive stable pastel/stripe seeds.
export const CATEGORY_ICONS: Record<string, IconName> = {
  all: 'apps', fertiliser: 'flask-outline', organic: 'leaf', straight: 'flask-outline', complex: 'flask-outline', water_soluble: 'water-outline', micronutrient: 'flask-outline', biofertiliser: 'sprout',
  seed: 'sprout', pesticide: 'spray-bottle', tools: 'tools',
};
export const pastelFor = (id: string) =>
  [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 6;
export const seedFor = (p: Pick<Product, 'id'>) =>
  [...p.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
