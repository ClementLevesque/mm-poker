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
    accent: '#e11d48',
    mtgBg: 'from-rose-900 to-rose-950',
    pkmnBg: 'from-rose-400 via-pink-300 to-rose-200',
    classicTint: 'bg-rose-50/50',
  },
  legumes: {
    icon: '🥕',
    accent: '#16a34a',
    mtgBg: 'from-emerald-900 to-emerald-950',
    pkmnBg: 'from-emerald-400 via-green-300 to-lime-200',
    classicTint: 'bg-emerald-50/50',
  },
  boissons: {
    icon: '🍹',
    accent: '#d97706',
    mtgBg: 'from-amber-800 to-amber-950',
    pkmnBg: 'from-amber-400 via-yellow-300 to-orange-200',
    classicTint: 'bg-amber-50/50',
  },
  boucherie: {
    icon: '🥩',
    accent: '#991b1b',
    mtgBg: 'from-red-900 to-red-950',
    pkmnBg: 'from-red-500 via-rose-400 to-orange-200',
    classicTint: 'bg-red-50/50',
  },
  maree: {
    icon: '🐟',
    accent: '#0284c7',
    mtgBg: 'from-sky-900 to-sky-950',
    pkmnBg: 'from-sky-400 via-cyan-300 to-blue-200',
    classicTint: 'bg-sky-50/50',
  },
};

function formatClassicRank(value: number): string {
  if (value === 13) return 'A';
  if (value === 12) return 'R';
  if (value === 11) return 'D';
  if (value === 10) return 'V';
  return String(value + 1);
}

export function GameCard({
  item,
  theme,
}: {
  item: DisplayCard;
  theme: CardTheme;
}) {
  if (theme === 'pokemon') return <PokemonCard item={item} />;
  if (theme === 'mtg') return <MtgCard item={item} />;
  return <ClassicCard item={item} />;
}

function PokemonCard({ item }: { item: DisplayCard }) {
  const { card, imageUrl, description, labels = [] } = item;
  const catStyle = card.isJoker ? null : CATEGORY_STYLE[card.category];

  return (
    <article className="w-52 rounded-2xl border-[6px] border-yellow-400 p-2.5 shadow-md text-stone-900 select-none flex flex-col justify-between aspect-[2.5/3.5] relative overflow-hidden">
      <div
        className={`absolute inset-0 bg-gradient-to-br ${
          card.isJoker
            ? 'from-amber-300 via-fuchsia-200 to-cyan-200'
            : catStyle!.pkmnBg
        } opacity-90`}
      />
      <div className="relative z-10 flex flex-col h-full gap-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-xs font-extrabold tracking-tight">
            {card.productName ?? 'Produit'}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[10px] font-bold uppercase opacity-75">VAL</span>
            <span className="text-sm font-black leading-none">
              {card.isJoker ? '★' : card.value}
            </span>
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/80 text-xs shadow-xs">
              {card.isJoker ? '🃏' : catStyle!.icon}
            </span>
          </div>
        </div>

        <div className="h-26 w-full overflow-hidden rounded-lg border-2 border-yellow-300 bg-white shadow-inner">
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
          {labels[0] && (
            <span className="rounded bg-emerald-600 px-1.5 text-[9px] text-white">
              {labels[0]}
            </span>
          )}
        </div>

        <p className="text-[10px] leading-snug text-stone-800 line-clamp-3 flex-1 bg-white/60 rounded p-1.5">
          {card.isJoker
            ? 'Remplace n’importe quelle catégorie et n’importe quelle valeur lors du calcul final.'
            : (description ?? 'Produit frais sélectionné sur mon-marche.fr.')}
        </p>

        <div className="flex flex-wrap gap-1 pt-0.5">
          {labels.slice(0, 3).map((l) => (
            <span
              key={l}
              className="rounded-full bg-stone-900/80 px-1.5 py-0.5 text-[9px] font-semibold text-white"
            >
              {l}
            </span>
          ))}
        </div>
      </div>
    </article>
  );
}

function MtgCard({ item }: { item: DisplayCard }) {
  const { card, imageUrl, subcategory, description, labels = [] } = item;
  const catStyle = card.isJoker ? null : CATEGORY_STYLE[card.category];

  return (
    <article className="w-52 rounded-xl bg-black p-2.5 shadow-lg text-stone-900 select-none aspect-[2.5/3.5] flex flex-col">
      <div
        className={`flex-1 rounded-md border border-stone-700 bg-gradient-to-b p-1.5 flex flex-col gap-1.5 ${
          card.isJoker
            ? 'from-amber-700 via-amber-900 to-stone-900'
            : catStyle!.mtgBg
        }`}
      >
        <div className="flex items-center justify-between gap-1 rounded bg-stone-100/95 px-2 py-1 border border-stone-400 shadow-xs">
          <span className="truncate font-serif text-xs font-bold">
            {card.productName ?? 'Produit'}
          </span>
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-stone-800 text-[11px] font-bold text-amber-300">
            {card.isJoker ? '★' : card.value}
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

        <div className="flex-1 rounded bg-amber-50/95 p-1.5 border border-stone-400 flex flex-col justify-between">
          <p className="font-serif text-[10px] leading-snug text-stone-800 line-clamp-3">
            {card.isJoker
              ? 'Peut adopter n’importe quelle catégorie et valeur pour former votre meilleure main.'
              : (description ?? 'Produit d’exception du catalogue mon-marche.fr.')}
          </p>
          {labels.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {labels.slice(0, 2).map((l) => (
                <span
                  key={l}
                  className="rounded border border-stone-400 bg-white px-1 text-[9px] font-semibold text-stone-700"
                >
                  {l}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end -mt-1">
          <span className="rounded bg-stone-100 border border-stone-500 px-2 py-0.5 font-serif text-xs font-bold shadow-xs">
            {card.isJoker ? '★ / ★' : `${card.value} / 13`}
          </span>
        </div>
      </div>
    </article>
  );
}

function ClassicCard({ item }: { item: DisplayCard }) {
  const { card, imageUrl, description, labels = [] } = item;
  const catStyle = card.isJoker ? null : CATEGORY_STYLE[card.category];
  const rankText = card.isJoker ? '★' : String(card.value);
  const classicHint = card.isJoker ? 'JOKER' : formatClassicRank(card.value);

  return (
    <article
      className={`w-52 rounded-2xl border-2 border-stone-300 p-3 shadow-md select-none aspect-[2.5/3.5] flex flex-col justify-between relative ${
        card.isJoker ? 'bg-amber-50/70' : catStyle!.classicTint
      }`}
    >
      <div className="flex items-start justify-between">
        <div
          className="flex flex-col items-center leading-none font-bold"
          style={{ color: card.isJoker ? '#b45309' : catStyle!.accent }}
        >
          <span className="text-lg">{rankText}</span>
          <span className="text-sm mt-0.5">{card.isJoker ? '🃏' : catStyle!.icon}</span>
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
          {card.isJoker ? 'Joker' : `${CATEGORY_LABELS[card.category]} · ${classicHint}`}
        </span>
      </div>

      <div className="flex flex-col items-center gap-1 my-1">
        <div className="h-20 w-20 overflow-hidden rounded-full border border-stone-300 bg-white shadow-xs">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={card.productName ?? 'Produit'}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-3xl">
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
        {labels.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1 pt-0.5">
            {labels.slice(0, 2).map((l) => (
              <span
                key={l}
                className="rounded-full bg-white/90 border border-stone-200 px-2 py-0.5 text-[9px] font-semibold text-stone-700"
              >
                {l}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-end justify-end">
        <div
          className="flex flex-col items-center leading-none font-bold rotate-180"
          style={{ color: card.isJoker ? '#b45309' : catStyle!.accent }}
        >
          <span className="text-lg">{rankText}</span>
          <span className="text-sm mt-0.5">{card.isJoker ? '🃏' : catStyle!.icon}</span>
        </div>
      </div>
    </article>
  );
}
