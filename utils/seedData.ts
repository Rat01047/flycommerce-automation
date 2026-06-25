/**
 * SeedData — Tier-1 FIXED fixtures (V0 carry-over, §12f).
 *
 * Created ONCE (bootstrap/seed step) and NEVER deleted by any test. Journey tests
 * depend on these as a stable backdrop (vendor creates `product` → customer buys it).
 * Ephemeral CRUD specs use Tier-2 faker data (utils/dataGenerator.ts) instead.
 */
export const SeedData = {
  brand: {
    name: 'Automation Brand',
    description: 'Fixed brand for journey tests',
    imageUrl: 'https://www.thethrive.in/wp-content/uploads/2022/03/All-You-Need-To-Know-About-Brand-Image.jpg',
  },
  category: {
    name: 'Automation Category',
    description: 'Fixed category for journey tests',
  },
  collection: {
    name: 'Automation Collection',
    description: 'Fixed collection for journey tests',
    imageUrl:
      'https://img.freepik.com/free-vector/new-collection-lettering-with-gradient-leaves-creative-inscription-leaves-center_1262-13804.jpg',
  },
  attribute: {
    name: 'Automation Size',
    type: 'Multiselect',
    options: ['S', 'M', 'L', 'XL'],
  },
  product: {
    name: 'Automation Product',
    price: '1200',
  },
} as const;
