import {
  CATEGORY_LABELS,
  type Card,
  type CardTheme,
  type Category,
} from '@mm-poker/game-engine';

export interface DisplayCard {
  card: Card;
  imageUrl?: string | null;
  subcategory?: string | null;
  description?: string | null;
  labels?: string[];
}

const CATEGORY_STYLE: Record<
  Category,
  { icon: string; accent: string; mtgBg: string; pkmnBg: string; classicTint: string }
> = {
  fruits: {
    icon: '🍓',
    accent: '#a21caf',
    mtgBg: 'from-fuchsia-700 via-purple-800 to-purple-950',
    pkmnBg: 'from-fuchsia-400 via-pink-300 to-purple-200',
    classicTint: 'bg-fuchsia-50/50',
  },
  legumes: {
    icon: '🥕',
    accent: '#15803d',
    mtgBg: 'from-emerald-700 via-emerald-800 to-emerald-950',
    pkmnBg: 'from-emerald-400 via-green-300 to-lime-200',
    classicTint: 'bg-emerald-50/50',
  },
  boissons: {
    icon: '🍹',
    accent: '#ca8a04',
    mtgBg: 'from-yellow-500 via-amber-500 to-amber-700',
    pkmnBg: 'from-yellow-300 via-amber-200 to-yellow-100',
    classicTint: 'bg-amber-50/60',
  },
  boucherie: {
    icon: '🥩',
    accent: '#b91c1c',
    mtgBg: 'from-red-700 via-red-800 to-red-950',
    pkmnBg: 'from-red-500 via-rose-400 to-red-200',
    classicTint: 'bg-red-50/50',
  },
  maree: {
    icon: '🐟',
    accent: '#0284c7',
    mtgBg: 'from-sky-600 via-blue-800 to-blue-950',
    pkmnBg: 'from-sky-400 via-cyan-300 to-blue-200',
    classicTint: 'bg-sky-50/50',
  },
};

const formatCardRank = (
  value: number,
): { label: string; badge: string | null } => {
  if (value === 13) return { label: 'A', badge: '⭐' };
  if (value === 12) return { label: 'R', badge: '👑' };
  if (value === 11) return { label: 'D', badge: '👸' };
  if (value === 10) return { label: 'V', badge: '⚔️' };
  return { label: String(value + 1), badge: null };
};

const PokemonCard = ({
  item,
  highlighted,
}: {
  item: DisplayCard;
  highlighted?: boolean;
}) => {
  const { card, imageUrl, description } = item;
  const catStyle = card.isJoker ? null : CATEGORY_STYLE[card.category];
  const rank = card.isJoker
    ? { label: '★', badge: '🃏' }
    : formatCardRank(card.value);

  return (
    <article
      className={`w-52 rounded-2xl border-[6px] border-yellow-400 p-2.5 shadow-md text-stone-900 select-none flex flex-col justify-between aspect-[2.5/3.5] relative overflow-hidden transition ${
        highlighted ? 'ring-4 ring-amber-400 shadow-[0_0_24px_rgba(250,204,21,0.75)] scale-[1.03]' : ''
      }`}
    >
      <div
        className={`absolute inset-0 bg-gradient-to-br ${
          card.isJoker
            ? 'from-amber-300 via-fuchsia-200 to-cyan-200'
            : catStyle!.pkmnBg
        } opacity-90`}
      />
      <div className="relative z-10 flex flex-col h-full gap-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="truncate text-xs font-extrabold tracking-tight">
            {card.productName ?? 'Produit'}
          </span>
          <span className="inline-flex items-center gap-0.5 shrink-0 rounded-lg bg-stone-950/90 px-2 py-0.5 text-lg font-black leading-none text-amber-300 shadow-xs">
            <span>{rank.label}</span>
            {rank.badge && <span className="text-xs">{rank.badge}</span>}
          </span>
        </div>

        <div className="h-28 w-full overflow-hidden rounded-lg border-2 border-yellow-300 bg-white shadow-inner">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={card.productName ?? 'Produit'}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-4xl">
              {card.isJoker ? '🃏' : catStyle!.icon}
            </div>
          )}
        </div>

        <div className="rounded bg-yellow-100/90 px-2 py-0.5 text-[10px] font-semibold text-stone-700 flex items-center justify-between">
          <span>{card.isJoker ? 'Joker du Marché' : CATEGORY_LABELS[card.category]}</span>
          <span>{card.isJoker ? '🃏' : catStyle!.icon}</span>
        </div>

        <p className="text-[10px] leading-snug text-stone-800 line-clamp-3 flex-1 bg-white/65 rounded p-1.5">
          {card.isJoker
            ? 'Remplace n’importe quelle catégorie et n’importe quelle valeur lors du calcul final.'
            : (description ?? 'Produit frais sélectionné sur mon-marche.fr.')}
        </p>

        <div className="flex items-end justify-start pt-0.5">
          <span className="inline-flex items-center gap-0.5 rounded-lg bg-stone-950/90 px-2 py-0.5 text-lg font-black leading-none text-amber-300 shadow-xs">
            <span>{rank.label}</span>
            {rank.badge && <span className="text-xs">{rank.badge}</span>}
          </span>
        </div>
      </div>
    </article>
  );
}

const MtgCard = ({
  item,
  highlighted,
}: {
  item: DisplayCard;
  highlighted?: boolean;
}) => {
  const { card, imageUrl, subcategory, description } = item;
  const catStyle = card.isJoker ? null : CATEGORY_STYLE[card.category];
  const rank = card.isJoker
    ? { label: '★', badge: '🃏' }
    : formatCardRank(card.value);

  return (
    <article
      className={`w-52 rounded-xl bg-black p-2.5 shadow-lg text-stone-900 select-none aspect-[2.5/3.5] flex flex-col transition ${
        highlighted ? 'ring-4 ring-amber-400 shadow-[0_0_24px_rgba(250,204,21,0.75)] scale-[1.03]' : ''
      }`}
    >
      <div
        className={`flex-1 rounded-md border border-stone-700 bg-gradient-to-b p-1.5 flex flex-col gap-1.5 ${
          card.isJoker
            ? 'from-amber-700 via-amber-900 to-stone-900'
            : catStyle!.mtgBg
        }`}
      >
        <div className="flex items-center justify-between gap-1 rounded bg-stone-100/95 px-2 py-0.5 border border-stone-400 shadow-xs">
          <span className="truncate font-serif text-xs font-bold">
            {card.productName ?? 'Produit'}
          </span>
          <span className="inline-flex items-center gap-0.5 shrink-0 rounded-md bg-stone-900 px-1.5 py-0.5 font-sans text-base font-black leading-none text-amber-300">
            <span>{rank.label}</span>
            {rank.badge && <span className="text-xs">{rank.badge}</span>}
          </span>
        </div>

        <div className="h-26 w-full overflow-hidden border border-stone-800 bg-stone-200">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={card.productName ?? 'Produit'}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-4xl">
              {card.isJoker ? '🃏' : catStyle!.icon}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between rounded bg-stone-100/95 px-2 py-0.5 border border-stone-400 text-[10px] font-serif font-semibold">
          <span className="truncate">
            {card.isJoker
              ? 'Artefact — Joker'
              : `${CATEGORY_LABELS[card.category]}${subcategory ? ` — ${subcategory}` : ''}`}
          </span>
          <span>{card.isJoker ? '🃏' : catStyle!.icon}</span>
        </div>

        <div className="flex-1 rounded bg-amber-50/95 p-1.5 border border-stone-400">
          <p className="font-serif text-[10px] leading-snug text-stone-800 line-clamp-3">
            {card.isJoker
              ? 'Peut adopter n’importe quelle catégorie et valeur pour former votre meilleure main.'
              : (description ?? 'Produit d’exception du catalogue mon-marche.fr.')}
          </p>
        </div>

        <div className="flex justify-start -mt-0.5">
          <span className="inline-flex items-center gap-0.5 rounded-md bg-stone-900 border border-amber-300/60 px-2 py-0.5 font-sans text-base font-black leading-none text-amber-300 shadow-xs">
            <span>{rank.label}</span>
            {rank.badge && <span className="text-xs">{rank.badge}</span>}
          </span>
        </div>
      </div>
    </article>
  );
}

const ClassicCard = ({
  item,
  highlighted,
}: {
  item: DisplayCard;
  highlighted?: boolean;
}) => {
  const { card, imageUrl, description } = item;
  const catStyle = card.isJoker ? null : CATEGORY_STYLE[card.category];
  const rank = card.isJoker
    ? { label: '★', badge: '🃏' }
    : formatCardRank(card.value);

  return (
    <article
      className={`w-52 rounded-2xl border-2 border-stone-300 p-2.5 shadow-md select-none aspect-[2.5/3.5] flex flex-col justify-between relative transition ${
        card.isJoker ? 'bg-amber-50/70' : catStyle!.classicTint
      } ${
        highlighted ? 'ring-4 ring-amber-400 shadow-[0_0_24px_rgba(250,204,21,0.75)] scale-[1.03]' : ''
      }`}
    >
      <div className="flex items-start justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1">
          <span>{card.isJoker ? '🃏' : catStyle!.icon}</span>
          <span>{card.isJoker ? 'Joker' : CATEGORY_LABELS[card.category]}</span>
        </span>
        <div
          className="flex items-center gap-0.5 leading-none font-black text-2xl"
          style={{ color: card.isJoker ? '#b45309' : catStyle!.accent }}
        >
          <span>{rank.label}</span>
          {rank.badge && <span className="text-sm">{rank.badge}</span>}
        </div>
      </div>

      <div className="flex flex-col items-center gap-0.5 my-0.5">
        <div className="h-36 w-full overflow-hidden rounded-xl border border-stone-300 bg-white shadow-xs">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={card.productName ?? 'Produit'}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-4xl">
              {card.isJoker ? '🃏' : catStyle!.icon}
            </div>
          )}
        </div>
        <h3 className="text-center text-xs font-bold text-stone-900 line-clamp-1 px-1">
          {card.productName ?? 'Produit'}
        </h3>
        <p className="text-center text-[10px] leading-snug text-stone-600 line-clamp-2 px-1">
          {card.isJoker
            ? 'Remplace n’importe quelle catégorie et valeur.'
            : (description ?? 'Produit frais sélectionné sur mon-marche.fr.')}
        </p>
      </div>

      <div className="flex items-end justify-start">
        <div
          className="flex items-center gap-0.5 leading-none font-black text-2xl"
          style={{ color: card.isJoker ? '#b45309' : catStyle!.accent }}
        >
          <span>{rank.label}</span>
          {rank.badge && <span className="text-sm">{rank.badge}</span>}
        </div>
      </div>
    </article>
  );
};

export const GameCard = ({
  item,
  theme,
  highlighted = false,
}: {
  item: DisplayCard;
  theme: CardTheme;
  highlighted?: boolean;
}) => {
  if (theme === 'pokemon') return <PokemonCard item={item} highlighted={highlighted} />;
  if (theme === 'mtg') return <MtgCard item={item} highlighted={highlighted} />;
  return <ClassicCard item={item} highlighted={highlighted} />;
};
