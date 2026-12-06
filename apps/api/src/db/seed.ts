import 'dotenv/config';
import { CATEGORIES, type Category } from '@mm-poker/game-engine';
import { db, pool } from './index.js';
import { products } from './schema.js';

const SAMPLE_PRODUCTS: Record<Category, string[]> = {
  fruits: [
    'Fraise Gariguette',
    'Mangue Avion',
    'Pomme Pink Lady',
    'Poire Comice',
    'Clémentine Corse',
    'Kiwi Vert',
    'Raisin Chasselas',
    'Pêche Blanche',
    'Abricot du Roussillon',
    'Framboise Bio',
    'Cerise Burlat',
    'Melon Charentais',
    'Citron de Menton',
  ],
  legumes: [
    'Tomate Cœur de Bœuf',
    'Avocat Hass',
    'Carotte des Sables',
    'Courgette Bio',
    'Aubergine Violette',
    'Poivron Rouge',
    'Brocoli Frais',
    'Asperge Verte',
    'Radis Rose',
    'Épinard Frais',
    'Chou-Fleur',
    'Haricot Vert Extra-Fin',
    'Pomme de Terre Grenaille',
  ],
  boissons: [
    'Jus d’Orange Pressé',
    'Cidre Brut Fermier',
    'Limonade Artisanale',
    'Jus de Pomme Trouble',
    'Thé Glacé Pêche',
    'Eau Pétillante Citron',
    'Kombucha Gingembre',
    'Smoothie Mangue Passion',
    'Nectar d’Abricot',
    'Bière Blonde Artisanale',
    'Jus de Tomate Épicé',
    'Infusion Menthe Citron',
    'Sirop de Fraise',
  ],
  boucherie: [
    'Entrecôte Maturée',
    'Filet Mignon de Porc',
    'Suprême de Volaille',
    'Côte de Bœuf',
    'Magret de Canard',
    'Pavé de Rumsteck',
    'Escalope de Veau',
    'Saucisse de Toulouse',
    'Côtelette d’Agneau',
    'Rôti de Veau',
    'Bavette d’Aloyau',
    'Poulet Fermier Label Rouge',
    'Tartare de Bœuf',
  ],
  maree: [
    'Pavé de Saumon Frais',
    'Dos de Cabillaud',
    'Crevettes Roses Bio',
    'Filet de Bar',
    'Dorade Royale',
    'Noix de Saint-Jacques',
    'Moules de Bouchot',
    'Huîtres Fines de Claire',
    'Filet de Truite',
    'Thon Rouge Ligne',
    'Lotte Queue',
    'Langoustines Fraîches',
    'Sardines de Bretagne',
  ],
};

async function seed() {
  const rows = CATEGORIES.flatMap((category) =>
    SAMPLE_PRODUCTS[category].map((name, idx) => ({
      externalId: `${category}-${idx + 1}`,
      name,
      category,
      active: true,
    })),
  );

  await db.insert(products).values(rows).onConflictDoNothing();
  console.log(`Seeded ${rows.length} sample products.`);
  await pool.end();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
