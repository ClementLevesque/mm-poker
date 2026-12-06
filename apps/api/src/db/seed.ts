import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORY_LABELS, type Category } from '@mm-poker/game-engine';
import { db, pool } from './index.js';
import { categories, products, badges } from './schema.js';

interface ExtractedProduct {
  externalId: string;
  name: string;
  image: string;
  category: Category;
  subcategory: string | null;
  description: string | null;
  labels: string[];
}

const DEFAULT_CATEGORIES: Array<{
  id: Category;
  name: string;
  imageUrl: string | null;
  logoUrl: string | null;
  color: string;
}> = [
  { id: 'fruits', name: CATEGORY_LABELS.fruits, imageUrl: null, logoUrl: null, color: '#e11d48' },
  { id: 'legumes', name: CATEGORY_LABELS.legumes, imageUrl: null, logoUrl: null, color: '#16a34a' },
  { id: 'boissons', name: CATEGORY_LABELS.boissons, imageUrl: null, logoUrl: null, color: '#d97706' },
  { id: 'boucherie', name: CATEGORY_LABELS.boucherie, imageUrl: null, logoUrl: null, color: '#991b1b' },
  { id: 'maree', name: CATEGORY_LABELS.maree, imageUrl: null, logoUrl: null, color: '#0284c7' },
];

const DEFAULT_BADGES = [
  {
    code: 'first_cycle',
    name: 'Premier Panier',
    description: 'Terminer son tout premier cycle de MM Poker.',
  },
  {
    code: 'full_house',
    name: 'Full au Marché',
    description: 'Réaliser un Full ou mieux en fin de cycle.',
  },
  {
    code: 'five_of_category',
    name: 'Mono-Rayon',
    description: 'Aligner 5 cartes de la même catégorie.',
  },
  {
    code: 'joker_holder',
    name: 'Main Chanceuse',
    description: 'Détenir un Joker du Marché dans sa main finale.',
  },
  {
    code: 'competition_champion',
    name: 'Champion du Marché',
    description: 'Terminer 1er d’une compétition.',
  },
];

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataPath = resolve(__dirname, '../../data/products.json');

async function seed() {
  await db.insert(categories).values(DEFAULT_CATEGORIES).onConflictDoNothing();
  await db.insert(badges).values(DEFAULT_BADGES).onConflictDoNothing();

  const raw = JSON.parse(readFileSync(dataPath, 'utf-8')) as ExtractedProduct[];

  const rows = raw.map((p) => ({
    externalId: p.externalId,
    name: p.name,
    categoryId: p.category,
    subcategory: p.subcategory,
    description: p.description,
    imageUrl: p.image,
    labels: p.labels,
    active: true,
  }));

  // Insert in chunks of 200 to keep queries fast and clean
  for (let i = 0; i < rows.length; i += 200) {
    await db
      .insert(products)
      .values(rows.slice(i, i + 200))
      .onConflictDoNothing();
  }

  console.log(
    `Seeded ${DEFAULT_CATEGORIES.length} categories and ${rows.length} products from products.json.`,
  );
  await pool.end();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
