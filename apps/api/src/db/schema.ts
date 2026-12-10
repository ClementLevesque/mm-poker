import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['player', 'admin']);
export const cardThemeEnum = pgEnum('card_theme', ['pokemon', 'mtg', 'classic']);
export const categoryEnum = pgEnum('product_category', [
  'fruits',
  'legumes',
  'boissons',
  'boucherie',
  'maree',
]);
export const competitionStatusEnum = pgEnum('competition_status', [
  'draft',
  'active',
  'completed',
]);
export const cycleStatusEnum = pgEnum('cycle_status', [
  'upcoming',
  'active',
  'completed',
]);
export const deckCardStatusEnum = pgEnum('deck_card_status', [
  'in_deck',
  'community',
  'hand',
  'booster',
  'discarded',
]);
export const boosterStatusEnum = pgEnum('booster_status', [
  'opened',
  'resolved',
]);

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull().default('player'),
  cardTheme: cardThemeEnum('card_theme').notNull().default('classic'),
  avatarUrl: text('avatar_url'),
  isBot: boolean('is_bot').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sessions = pgTable('sessions', {
  token: text('token').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const categories = pgTable('categories', {
  id: categoryEnum('id').primaryKey(),
  name: text('name').notNull(),
  imageUrl: text('image_url'),
  logoUrl: text('logo_url'),
  color: text('color'),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  externalId: text('external_id').notNull().unique(),
  name: text('name').notNull(),
  categoryId: categoryEnum('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  subcategory: text('subcategory'),
  description: text('description'),
  imageUrl: text('image_url'),
  labels: jsonb('labels').$type<string[]>().notNull().default([]),
  active: boolean('active').notNull().default(true),
});

export const competitions = pgTable('competitions', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  cyclesCount: integer('cycles_count').notNull().default(4),
  status: competitionStatusEnum('status').notNull().default('draft'),
  startedAt: timestamp('started_at', { withTimezone: true }),
  endedAt: timestamp('ended_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const cycles = pgTable(
  'cycles',
  {
    id: serial('id').primaryKey(),
    competitionId: integer('competition_id')
      .notNull()
      .references(() => competitions.id, { onDelete: 'cascade' }),
    cycleNumber: integer('cycle_number').notNull(),
    kFactor: integer('k_factor').notNull().default(1),
    currentDay: integer('current_day').notNull().default(1), // 1..5
    status: cycleStatusEnum('status').notNull().default('upcoming'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('cycles_competition_number_uidx').on(
      t.competitionId,
      t.cycleNumber,
    ),
  ],
);

export const cycleParticipants = pgTable(
  'cycle_participants',
  {
    id: serial('id').primaryKey(),
    cycleId: integer('cycle_id')
      .notNull()
      .references(() => cycles.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: timestamp('joined_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex('cycle_participants_uidx').on(t.cycleId, t.userId)],
);

export const deckCards = pgTable(
  'deck_cards',
  {
    id: serial('id').primaryKey(),
    cycleId: integer('cycle_id')
      .notNull()
      .references(() => cycles.id, { onDelete: 'cascade' }),
    productId: integer('product_id').references(() => products.id),
    categoryId: categoryEnum('category_id').references(() => categories.id, {
      onDelete: 'restrict',
    }),
    value: integer('value'), // 1..13, null if joker
    isJoker: boolean('is_joker').notNull().default(false),
    position: integer('position').notNull(),
    status: deckCardStatusEnum('status').notNull().default('in_deck'),
    ownerUserId: integer('owner_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    revealedDay: integer('revealed_day'), // 1..5 for community cards
  },
  (t) => [uniqueIndex('deck_cards_cycle_pos_uidx').on(t.cycleId, t.position)],
);

export const dailyBoosters = pgTable(
  'daily_boosters',
  {
    id: serial('id').primaryKey(),
    cycleId: integer('cycle_id')
      .notNull()
      .references(() => cycles.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    day: integer('day').notNull(), // 1..5
    status: boosterStatusEnum('status').notNull().default('opened'),
    openedAt: timestamp('opened_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('daily_boosters_cycle_user_day_uidx').on(
      t.cycleId,
      t.userId,
      t.day,
    ),
  ],
);

export const cycleResults = pgTable(
  'cycle_results',
  {
    id: serial('id').primaryKey(),
    cycleId: integer('cycle_id')
      .notNull()
      .references(() => cycles.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    handRank: integer('hand_rank').notNull(),
    handLabel: text('hand_label').notNull(),
    tieBreakers: jsonb('tie_breakers').$type<number[]>().notNull(),
    position: integer('position').notNull(),
    points: integer('points').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex('cycle_results_cycle_user_uidx').on(t.cycleId, t.userId)],
);

export const badges = pgTable('badges', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
});

export const userBadges = pgTable(
  'user_badges',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    badgeId: integer('badge_id')
      .notNull()
      .references(() => badges.id, { onDelete: 'cascade' }),
    earnedAt: timestamp('earned_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex('user_badges_uidx').on(t.userId, t.badgeId)],
);
