import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CATEGORY_LABELS,
  COMMUNITY_CARDS_COUNT,
  HAND_RANK_LABELS,
  HandRank,
  compareEvaluatedHands,
  evaluateHand,
  type CardTheme,
  type EvaluatedHand,
} from '@mm-poker/game-engine';
import { api, type HydratedDeckCard, type PlayState } from '../lib/api';
import { GameCard } from '../components/GameCard';

const formatRankToken = (value: number): string => {
  if (value === 13) return 'A ⭐';
  if (value === 12) return 'R 👑';
  if (value === 11) return 'D 👸';
  if (value === 10) return 'V ⚔️';
  return String(value + 1);
};

const describeHand = (ev: EvaluatedHand): string => {
  const [v1, v2] = ev.tieBreakers;
  switch (ev.rank) {
    case HandRank.SevenOfCategory:
      return ev.highlightCategory
        ? `7 cartes ${CATEGORY_LABELS[ev.highlightCategory]}`
        : '7 cartes de même catégorie';
    case HandRank.FiveOfAKind:
      return v1 ? `5+ cartes de ${formatRankToken(v1)}` : ev.label;
    case HandRank.FourOfAKind:
      return v1 ? `Carré de ${formatRankToken(v1)}` : ev.label;
    case HandRank.FiveOfCategory:
      return ev.highlightCategory
        ? `Rayon ${CATEGORY_LABELS[ev.highlightCategory]} (hauteur ${v1 ? formatRankToken(v1) : ''})`
        : ev.label;
    case HandRank.FullHouse:
      return v1 && v2
        ? `Brelan de ${formatRankToken(v1)} + Paire de ${formatRankToken(v2)}`
        : ev.label;
    case HandRank.ThreeOfAKind:
      return v1 ? `Brelan de ${formatRankToken(v1)}` : ev.label;
    case HandRank.TwoPair:
      return v1 && v2
        ? `Paires de ${formatRankToken(v1)} et ${formatRankToken(v2)}`
        : ev.label;
    case HandRank.Pair:
      return v1 ? `Paire de ${formatRankToken(v1)}` : ev.label;
    case HandRank.HighCard:
      return v1 ? `Plus forte carte : ${formatRankToken(v1)}` : 'Aucune carte';
  }
};

const ALL_RANKS: HandRank[] = [
  HandRank.HighCard,
  HandRank.Pair,
  HandRank.TwoPair,
  HandRank.ThreeOfAKind,
  HandRank.FullHouse,
  HandRank.FiveOfCategory,
  HandRank.FourOfAKind,
  HandRank.FiveOfAKind,
  HandRank.SevenOfCategory,
];

const BestHandBanner = ({
  currentEval,
  previewEval,
  isSwapping,
  focusActiveCards,
  onFocusChange,
}: {
  currentEval: EvaluatedHand;
  previewEval: EvaluatedHand | null;
  isSwapping: boolean;
  focusActiveCards: boolean;
  onFocusChange: (active: boolean) => void;
}) => {
  const displayed = isSwapping && previewEval ? previewEval : currentEval;
  const diff =
    isSwapping && previewEval
      ? compareEvaluatedHands(previewEval, currentEval)
      : 0;

  return (
    <section
      onMouseEnter={() => onFocusChange(true)}
      onMouseLeave={() => onFocusChange(false)}
      className={`rounded-2xl border-2 p-5 transition shadow-xs ${
        focusActiveCards
          ? 'border-indigo-500 bg-indigo-50/80'
          : 'border-indigo-200 bg-white'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              {isSwapping
                ? 'Aperçu après échange'
                : 'Meilleure combinaison actuelle'}
            </span>
            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
              Palier {displayed.rank + 1}/9
            </span>
            {isSwapping && previewEval && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  diff > 0
                    ? 'bg-emerald-600 text-white'
                    : diff < 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-stone-200 text-stone-700'
                }`}
              >
                {diff > 0
                  ? '▲ Améliore ta main'
                  : diff < 0
                    ? '▼ Affaiblit ta main'
                    : '= Force équivalente'}
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-2xl font-black text-stone-900">
              {displayed.label}
            </h2>
            <span className="text-sm font-semibold text-stone-600">
              — {describeHand(displayed)}
            </span>
          </div>
        </div>

        <span className="text-xs font-medium text-stone-500">
          Survole ce bandeau pour isoler les cartes actives
        </span>
      </div>

      {/* 9-tier hand strength gauge */}
      <div className="mt-4 grid grid-cols-9 gap-1.5">
        {ALL_RANKS.map((r) => {
          const reached = r <= displayed.rank;
          const isCurrent = r === displayed.rank;
          return (
            <div key={r} className="space-y-1">
              <div
                className={`h-2 rounded-full transition-all ${
                  isCurrent
                    ? 'bg-amber-400 ring-2 ring-amber-300'
                    : reached
                      ? 'bg-emerald-600'
                      : 'bg-stone-200'
                }`}
              />
              <div
                className={`truncate text-[9px] text-center ${
                  isCurrent
                    ? 'font-black text-stone-900'
                    : reached
                      ? 'font-semibold text-emerald-700'
                      : 'text-stone-400'
                }`}
                title={HAND_RANK_LABELS[r]}
              >
                {HAND_RANK_LABELS[r]}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

const CardBack = () => {
  return (
    <div className="w-52 aspect-[2.5/3.5] rounded-2xl border-2 border-mm-stroke bg-mm-cream p-2 shadow-md select-none flex">
      <div
        className="relative flex-1 rounded-xl border-2 border-mm-promo/70 bg-mm-forest p-2 flex flex-col items-center justify-center overflow-hidden"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(164, 201, 169, 0.1) 0px, rgba(164, 201, 169, 0.1) 2px, transparent 2px, transparent 10px), repeating-linear-gradient(-45deg, rgba(164, 201, 169, 0.1) 0px, rgba(164, 201, 169, 0.1) 2px, transparent 2px, transparent 10px)',
        }}
      >
        <div className="pointer-events-none absolute inset-1.5 rounded-lg border border-mm-promo/35" />

        <div className="relative z-10 flex flex-col items-center gap-3 px-3">
          <img
            src="/logo/large-white.png"
            alt="mon-marche.fr"
            className="w-36 object-contain drop-shadow"
          />
          <span className="h-px w-14 bg-mm-promo/50" />
          <span className="text-[10px] font-black uppercase tracking-[0.28em] text-mm-promo">
            MM Poker
          </span>
        </div>
      </div>
    </div>
  );
}

const CommunityCardSlot = ({
  day,
  revealed,
  theme,
  isToday,
  highlighted,
  inBestHand,
  dimmed,
  onHoverValue,
}: {
  day: number;
  revealed?: HydratedDeckCard;
  theme: CardTheme;
  isToday: boolean;
  highlighted: boolean;
  inBestHand: boolean;
  dimmed: boolean;
  onHoverValue: (val: number | null) => void;
}) => {
  // Start unflipped when a card for today appears so the 3D flip plays on initial arrival too
  const [flipped, setFlipped] = useState(Boolean(revealed) && !isToday);

  useEffect(() => {
    if (!revealed) {
      setFlipped(false);
      return;
    }
    const id = requestAnimationFrame(() => setFlipped(true));
    return () => cancelAnimationFrame(id);
  }, [revealed?.deckCardId]);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className={`card-flip-scene relative w-52 aspect-[2.5/3.5] transition-opacity ${
          dimmed ? 'opacity-40' : 'opacity-100'
        }`}
        onMouseEnter={() =>
          onHoverValue(revealed && !revealed.card.isJoker ? revealed.card.value : null)
        }
        onMouseLeave={() => onHoverValue(null)}
      >
        <div
          className={`card-flip-inner h-full w-full ${flipped ? 'is-flipped' : ''}`}
        >
          <div className="card-flip-face absolute inset-0">
            <CardBack />
          </div>
          <div
            className={`card-flip-face card-flip-front absolute inset-0 rounded-2xl ${
              inBestHand && flipped && !highlighted
                ? 'ring-3 ring-indigo-600 shadow-md'
                : isToday && flipped && !highlighted
                  ? 'ring-2 ring-mm-party shadow-lg'
                  : ''
            }`}
          >
            {revealed && (
              <GameCard item={revealed} theme={theme} highlighted={highlighted} />
            )}
            {inBestHand && flipped && (
              <span className="pointer-events-none absolute -top-2 -left-2 z-20 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-black text-white shadow">
                ✓ Main
              </span>
            )}
          </div>
        </div>
      </div>

      <span
        className={`text-[11px] font-semibold ${
          revealed
            ? isToday
              ? 'text-mm-action font-bold'
              : 'text-mm-secondary'
            : 'text-mm-secondary/75'
        }`}
      >
        {revealed
          ? isToday
            ? `Jour ${day} • Aujourd’hui`
            : `Jour ${day}`
          : `Révélée au Jour ${day}`}
      </span>
    </div>
  );
};

const BoosterPack = ({
  opening,
  onOpen,
}: {
  opening: boolean;
  onOpen: () => void;
}) => {
  const [tilt, setTilt] = useState({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 50,
    active: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (opening) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width; // 0..1
    const py = (e.clientY - rect.top) / rect.height; // 0..1
    const ry = (px - 0.5) * 28; // -14deg .. +14deg (axe vertical)
    const rx = (0.5 - py) * 24; // -12deg .. +12deg (axe horizontal)
    setTilt({
      rx,
      ry,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-6 py-4">
      {/* MTG-style foil booster pack with 3D mouse tilt & holographic sheen */}
      <div style={{ perspective: '900px' }}>
        <div
          role="button"
          tabIndex={0}
          onClick={() => !opening && onOpen()}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onKeyDown={(e) => {
            if (!opening && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              onOpen();
            }
          }}
          style={{
            transform: opening
              ? 'scale(0.95)'
              : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.active ? 1.04 : 1})`,
            transition: tilt.active
              ? 'transform 60ms linear'
              : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
            transformStyle: 'preserve-3d',
          }}
          className={`group relative w-44 select-none ${
            opening ? 'cursor-wait' : 'cursor-pointer'
          }`}
        >
          {opening && (
            <div className="animate-booster-glow pointer-events-none absolute -inset-5 rounded-3xl bg-mm-promo/70 blur-xl" />
          )}

          {/* Top crimped foil seal (tears off on open) */}
          <div
            className={`relative z-20 h-6 w-full border-x border-t border-mm-party/80 shadow-xs ${
              opening ? 'animate-booster-tear' : ''
            }`}
            style={{
              background:
                'repeating-linear-gradient(90deg, #b8862b 0px, #FDDC68 3px, #9a6d1f 5px, #E9B158 7px)',
            }}
          />

          {/* Foil pack body with metallic vertical sheen */}
          <div
            className="relative h-60 w-full border-x border-mm-forest/80 px-4 py-6 shadow-2xl flex flex-col items-center justify-between overflow-hidden"
            style={{
              background:
                'linear-gradient(105deg, #002101 0%, #003301 20%, #428E4C 48%, #003301 76%, #001b01 100%)',
            }}
          >
            {/* Metallic vertical highlight & side shading to evoke a 3D pouch */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(0,0,0,0.42) 0%, rgba(255,255,255,0.16) 24%, rgba(255,255,255,0.03) 50%, rgba(255,255,255,0.2) 78%, rgba(0,0,0,0.45) 100%)',
              }}
            />

            {/* Dynamic holographic glare following the cursor */}
            <div
              className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-200"
              style={{
                opacity: tilt.active ? 1 : 0,
                background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255, 255, 255, 0.52) 0%, rgba(253, 220, 104, 0.28) 26%, rgba(143, 216, 228, 0.14) 50%, transparent 72%)`,
                mixBlendMode: 'overlay',
              }}
            />

            {/* Subtle golden diamond emblem behind artwork */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-20">
              <div className="h-28 w-28 rotate-45 border-2 border-mm-promo bg-mm-promo/20" />
            </div>

            <img
              src="/logo/large-white.png"
              alt="mon-marche.fr"
              className="relative z-10 w-32 object-contain drop-shadow"
            />

            <div className="relative z-10 flex flex-col items-center text-center">
              <span className="text-4xl drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]">
                🃏
              </span>
              <span className="mt-2 text-xl font-black tracking-tight text-white drop-shadow">
                MM <span className="text-mm-promo">POKER</span>
              </span>
            </div>

            <div className="relative z-10 h-1 w-16 rounded-full bg-gradient-to-r from-transparent via-mm-promo to-transparent" />
          </div>

          {/* Bottom crimped foil seal */}
          <div
            className="relative z-10 h-6 w-full border-x border-b border-mm-party/80 shadow-md"
            style={{
              background:
                'repeating-linear-gradient(90deg, #b8862b 0px, #FDDC68 3px, #9a6d1f 5px, #E9B158 7px)',
            }}
          />
        </div>
      </div>

      {/* Explanation & Open button next to the booster */}
      <div className="max-w-xs space-y-3 text-left">
        <p className="text-sm font-bold text-mm-forest leading-snug">
          Ouvre le booster et découvre tes 2 nouvelles cartes.
        </p>
        <p className="text-xs text-mm-secondary leading-relaxed">
          Tu pourras ensuite en choisir une pour remplacer une carte de ta main,
          ou passer.
        </p>
        <button
          type="button"
          onClick={onOpen}
          disabled={opening}
          className="rounded-xl bg-mm-action px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-mm-action-hover disabled:opacity-50 transition"
        >
          {opening ? 'Ouverture…' : 'Ouvrir le booster'}
        </button>
      </div>
    </div>
  );
};

const BoosterCardSlot = ({
  item,
  index,
  theme,
  selected,
  highlighted,
  animateReveal,
  onSelect,
  onHoverValue,
}: {
  item: HydratedDeckCard;
  index: number;
  theme: CardTheme;
  selected: boolean;
  highlighted: boolean;
  animateReveal: boolean;
  onSelect: () => void;
  onHoverValue: (val: number | null) => void;
}) => {
  const [flipped, setFlipped] = useState(!animateReveal);

  useEffect(() => {
    if (!animateReveal) {
      setFlipped(true);
      return;
    }
    setFlipped(false);
    const timer = setTimeout(() => setFlipped(true), 160 + index * 240);
    return () => clearTimeout(timer);
  }, [item.deckCardId, animateReveal, index]);

  return (
    <div
      onClick={onSelect}
      onMouseEnter={() => onHoverValue(!item.card.isJoker ? item.card.value : null)}
      onMouseLeave={() => onHoverValue(null)}
      style={animateReveal ? { animationDelay: `${index * 120}ms` } : undefined}
      className={`cursor-pointer rounded-2xl transition ${
        animateReveal ? 'animate-booster-rise' : ''
      } ${selected ? 'ring-4 ring-emerald-500 scale-[1.02]' : ''}`}
    >
      <div className="card-flip-scene relative w-52 aspect-[2.5/3.5]">
        <div
          className={`card-flip-inner h-full w-full ${flipped ? 'is-flipped' : ''}`}
        >
          <div className="card-flip-face absolute inset-0">
            <CardBack />
          </div>
          <div className="card-flip-face card-flip-front absolute inset-0">
            <GameCard item={item} theme={theme} highlighted={highlighted} />
            {flipped && (
              <span
                className={`pointer-events-none absolute -top-2 -right-2 z-20 rounded-full px-2.5 py-0.5 text-[10px] font-black shadow ${
                  selected
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-400 text-stone-950'
                }`}
              >
                {selected ? '+ Entrante' : 'BOOSTER'}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const CycleRevealModal = ({
  competitionId,
  competitionName,
  cyclesCount,
  summary,
  onClose,
}: {
  competitionId: number;
  competitionName: string;
  cyclesCount: number;
  summary: NonNullable<PlayState['lastCompletedCycle']>;
  onClose: () => void;
}) => {
  const navigate = useNavigate();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 backdrop-blur-xs p-4">
      <div className="animate-modal-pop relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-mm-promo/80 bg-mm-forest text-white shadow-2xl">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              'radial-gradient(circle at 50% 0%, rgba(253, 220, 104, 0.7), transparent 65%)',
          }}
        />

        <div className="relative z-10 p-7 text-center space-y-5">
          <div className="text-5xl">
            {summary.competitionCompleted ? '🏆' : '🎉'}
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300">
              {competitionName}
            </span>
            <h2 className="mt-1 text-2xl font-black">
              {summary.competitionCompleted
                ? 'Compétition terminée !'
                : `Résultat du Cycle ${summary.cycleNumber}/${cyclesCount}`}
            </h2>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
              Ta main finale retenue
            </div>
            <div className="text-2xl font-black text-amber-300">
              {summary.handLabel}
            </div>
            <div className="pt-2 flex items-center justify-center gap-5 border-t border-white/10 text-sm">
              <div>
                <div className="text-[10px] uppercase text-emerald-200/80">
                  Rang
                </div>
                <div className="text-2xl font-black text-amber-300">
                  #{summary.position}/{summary.participantsCount}
                </div>
              </div>
              <div className="h-8 w-px bg-white/15" />
              <div>
                <div className="text-[10px] uppercase text-emerald-200/80">
                  Points
                </div>
                <div className="text-2xl font-black text-emerald-300">
                  +{summary.points}
                </div>
              </div>
              <div className="h-8 w-px bg-white/15" />
              <div>
                <div className="text-[10px] uppercase text-emerald-200/80">
                  Cumul
                </div>
                <div className="text-2xl font-black text-white">
                  {summary.myTotalPoints} pts
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate({
                  to: '/competitions/$competitionId',
                  params: { competitionId: String(competitionId) },
                });
              }}
              className="w-full rounded-xl bg-amber-400 py-3 text-sm font-black uppercase tracking-wider text-stone-950 shadow-lg hover:bg-amber-300 transition"
            >
              {summary.competitionCompleted
                ? 'Voir le podium final & les mains 🏆'
                : `Voir le classement & les mains du Cycle ${summary.cycleNumber}`}
            </button>

            {!summary.competitionCompleted && (
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl border border-white/25 bg-white/10 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/20 transition"
              >
                Passer au Cycle {summary.cycleNumber + 1} ▶
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const PlayPage = ({ competitionId }: { competitionId?: number }) => {
  const qc = useQueryClient();
  const [selectedBoosterId, setSelectedBoosterId] = useState<number | null>(null);
  const [selectedHandId, setSelectedHandId] = useState<number | null>(null);
  const [hoveredValue, setHoveredValue] = useState<number | null>(null);
  const [focusActiveCards, setFocusActiveCards] = useState(false);
  const [isOpeningPack, setIsOpeningPack] = useState(false);
  const [justOpenedBooster, setJustOpenedBooster] = useState(false);
  const [dismissedCycleId, setDismissedCycleId] = useState<number | null>(null);

  const meQuery = useQuery({ queryKey: ['me'], queryFn: api.me });
  const playQuery = useQuery({
    queryKey: ['play', competitionId ?? 'default'],
    queryFn: () => api.play(competitionId),
    enabled: Boolean(meQuery.data?.user),
  });

  const openMutation = useMutation({
    mutationFn: async (cycleId: number) => {
      setIsOpeningPack(true);
      const [res] = await Promise.all([
        api.openBooster(cycleId),
        new Promise((r) => setTimeout(r, 520)),
      ]);
      return res;
    },
    onSuccess: async () => {
      setJustOpenedBooster(true);
      await qc.invalidateQueries({ queryKey: ['play'] });
      setIsOpeningPack(false);
    },
    onError: () => {
      setIsOpeningPack(false);
    },
  });

  const resolveMutation = useMutation({
    mutationFn: (vars: {
      cycleId: number;
      keepBoosterCardId?: number | null;
      discardHandCardId?: number | null;
    }) =>
      api.resolveBooster(vars.cycleId, {
        keepBoosterCardId: vars.keepBoosterCardId,
        discardHandCardId: vars.discardHandCardId,
      }),
    onSuccess: () => {
      setSelectedBoosterId(null);
      setSelectedHandId(null);
      setJustOpenedBooster(false);
      qc.invalidateQueries({ queryKey: ['play'] });
    },
  });

  if (meQuery.isPending) {
    return <p className="text-sm text-stone-500">Chargement…</p>;
  }

  if (!meQuery.data?.user) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold">Connecte-toi pour accéder à la table</h1>
        <p className="mt-2 text-sm text-stone-600">
          Utilise ton compte ou la barre Mode Démo en bas de l’écran.
        </p>
        <Link
          to="/login"
          className="mt-4 inline-block rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white"
        >
          Se connecter
        </Link>
      </div>
    );
  }

  const theme = meQuery.data.user.cardTheme;

  if (playQuery.isPending) {
    return <p className="text-sm text-stone-500">Chargement de la table…</p>;
  }

  const state = playQuery.data;
  const userId = meQuery.data.user.id;
  const lastCompleted = state?.lastCompletedCycle ?? null;
  const seenKey = lastCompleted
    ? `mm_poker_seen_cycle_${userId}_${lastCompleted.cycleId}`
    : null;
  const alreadySeen =
    !lastCompleted ||
    dismissedCycleId === lastCompleted.cycleId ||
    (seenKey !== null && localStorage.getItem(seenKey) === '1');

  const handleCloseReveal = () => {
    if (seenKey && lastCompleted) {
      localStorage.setItem(seenKey, '1');
      setDismissedCycleId(lastCompleted.cycleId);
    }
  };

  if (!state?.competition || !state.cycle) {
    return (
      <>
        {state?.competition && lastCompleted && !alreadySeen && (
          <CycleRevealModal
            competitionId={state.competition.id}
            competitionName={state.competition.name}
            cyclesCount={state.competition.cyclesCount}
            summary={lastCompleted}
            onClose={handleCloseReveal}
          />
        )}
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center space-y-3">
          <h1 className="text-xl font-bold text-stone-900">
            {state?.competition?.status === 'completed'
              ? `${state.competition.name} est terminée !`
              : 'Aucune compétition active pour le moment'}
          </h1>
          <p className="text-sm text-stone-600">
            Consulte le podium des compétitions terminées ou lance une nouvelle
            partie depuis le Mode Démo / l’Admin.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            {state?.competition?.status === 'completed' ? (
              <Link
                to="/competitions/$competitionId"
                params={{ competitionId: String(state.competition.id) }}
                className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-black text-stone-950"
              >
                Voir le podium final 🏆
              </Link>
            ) : (
              <Link
                to="/competitions"
                className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white"
              >
                Voir les compétitions
              </Link>
            )}
          </div>
        </div>
      </>
    );
  }

  const { competition, cycle, communityCards = [], handCards = [], booster } = state;

  // Compute live preview if user selected a swap
  let previewEval = state.currentEvaluation ?? null;
  if (selectedBoosterId && selectedHandId && booster?.cards) {
    const keepCard = booster.cards.find((c) => c.deckCardId === selectedBoosterId);
    if (keepCard) {
      const nextHand = handCards
        .filter((h) => h.deckCardId !== selectedHandId)
        .map((h) => h.card);
      previewEval = evaluateHand([
        ...communityCards.map((c) => c.card),
        ...nextHand,
        keepCard.card,
      ]);
    }
  }

  const isSwapping = Boolean(selectedBoosterId && selectedHandId);
  const displayedEval = isSwapping && previewEval ? previewEval : state.currentEvaluation;
  const activeCardIds = new Set(displayedEval?.contributingCardIds ?? []);

  return (
    <div className="space-y-6 pb-16">
      {lastCompleted && !alreadySeen && (
        <CycleRevealModal
          competitionId={competition.id}
          competitionName={competition.name}
          cyclesCount={competition.cyclesCount}
          summary={lastCompleted}
          onClose={handleCloseReveal}
        />
      )}
      {/* Status banner */}
      <section className="rounded-2xl bg-mm-forest text-mm-cream p-5 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-mm-promo">
            {competition.name}
          </span>
          <h1 className="mt-1 text-2xl font-black text-white">
            Cycle {cycle.cycleNumber}/{competition.cyclesCount} — Jour{' '}
            {cycle.currentDay}/5
          </h1>
          <p className="mt-1 text-xs text-mm-mint/90">
            {cycle.participantsCount} joueurs en lice • Sabot K={cycle.kFactor} •{' '}
            {cycle.deckRemaining} cartes restantes dans la pioche commune
          </p>
        </div>
      </section>

      {!state.isParticipating && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Tu t’es inscrit pendant ce cycle : tu rejoindras automatiquement la
          table au lancement du prochain cycle. En attendant, tu peux consulter
          tes badges dans ton profil.
        </div>
      )}

      {/* Best current hand spotlight */}
      {state.isParticipating && state.currentEvaluation && (
        <BestHandBanner
          currentEval={state.currentEvaluation}
          previewEval={previewEval}
          isSwapping={isSwapping}
          focusActiveCards={focusActiveCards}
          onFocusChange={setFocusActiveCards}
        />
      )}

      {/* 5 Community cards */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
          Cartes communes ({communityCards.length}/{COMMUNITY_CARDS_COUNT} révélées)
        </h2>
        <div className="flex flex-wrap gap-3">
          {Array.from({ length: COMMUNITY_CARDS_COUNT }, (_, idx) => {
            const day = idx + 1;
            const revealed = communityCards.find((c) => c.revealedDay === day);
            const inBestHand = Boolean(
              revealed && activeCardIds.has(revealed.card.id),
            );
            const isHighlighted =
              hoveredValue !== null &&
              Boolean(revealed && !revealed.card.isJoker && revealed.card.value === hoveredValue);
            return (
              <CommunityCardSlot
                key={`community-${cycle.id}-${day}`}
                day={day}
                revealed={revealed}
                theme={theme}
                isToday={day === cycle.currentDay}
                highlighted={isHighlighted}
                inBestHand={inBestHand}
                dimmed={focusActiveCards && Boolean(revealed) && !inBestHand}
                onHoverValue={setHoveredValue}
              />
            );
          })}
        </div>
      </section>

      {/* Player's 2 private cards + Daily Booster */}
      {state.isParticipating && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border-2 border-mm-label bg-mm-mint/45 p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-mm-action text-xs text-white">
                  🖐
                </span>
                <h2 className="text-xs font-black uppercase tracking-wider text-mm-forest">
                  MAIN
                </h2>
              </div>
              {booster?.status === 'opened' && (
                <span className="rounded-full bg-mm-gift/15 px-2.5 py-0.5 text-[11px] font-bold text-mm-gift">
                  Clique une carte à remplacer
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-3">
              {handCards.map((item) => {
                const isSelected = selectedHandId === item.deckCardId;
                const inBestHand = activeCardIds.has(item.card.id);
                const isHighlighted =
                  hoveredValue !== null &&
                  !item.card.isJoker &&
                  item.card.value === hoveredValue;
                const dimmed = focusActiveCards && !inBestHand;
                return (
                  <div
                    key={item.deckCardId}
                    onMouseEnter={() =>
                      setHoveredValue(!item.card.isJoker ? item.card.value : null)
                    }
                    onMouseLeave={() => setHoveredValue(null)}
                    onClick={() => {
                      if (booster?.status === 'opened') {
                        setSelectedHandId(isSelected ? null : item.deckCardId);
                      }
                    }}
                    className={`relative rounded-2xl transition ${
                      dimmed ? 'opacity-40' : 'opacity-100'
                    } ${booster?.status === 'opened' ? 'cursor-pointer' : ''} ${
                      isSelected
                        ? 'ring-4 ring-rose-500 scale-[1.02]'
                        : inBestHand && !isHighlighted
                          ? 'ring-3 ring-indigo-600'
                          : ''
                    }`}
                  >
                    <GameCard
                      item={item}
                      theme={theme}
                      highlighted={isHighlighted}
                    />
                    {inBestHand && !isSelected && (
                      <span className="pointer-events-none absolute -top-2 -left-2 z-20 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-black text-white shadow">
                        ✓ Main
                      </span>
                    )}
                    {isSelected && (
                      <span className="pointer-events-none absolute -top-2 -right-2 z-20 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-black text-white shadow">
                        ✕ Sortante
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border-2 border-mm-party/70 bg-mm-promo-light p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-mm-promo text-xs text-mm-forest">
                  ✨
                </span>
                <h2 className="text-xs font-black uppercase tracking-wider text-mm-forest">
                  Cartes du jour {cycle.currentDay}
                </h2>
              </div>
              <span className="rounded-full bg-mm-promo/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-mm-forest">
                Booster temporaire
              </span>
            </div>

            {booster?.status === 'available' && (
              <BoosterPack
                opening={isOpeningPack || openMutation.isPending}
                onOpen={() => openMutation.mutate(cycle.id)}
              />
            )}

            {booster?.status === 'opened' && (
              <div className="space-y-4">
                <p className="text-xs text-stone-600">
                  Sélectionne <strong>1 carte du booster</strong> puis{' '}
                  <strong>1 carte de ta main</strong> pour l’échanger, ou
                  passe pour défausser le booster.
                </p>
                <div className="flex flex-wrap gap-3">
                  {booster.cards.map((item, idx) => {
                    const isHighlighted =
                      hoveredValue !== null &&
                      !item.card.isJoker &&
                      item.card.value === hoveredValue;
                    return (
                      <BoosterCardSlot
                        key={item.deckCardId}
                        item={item}
                        index={idx}
                        theme={theme}
                        selected={selectedBoosterId === item.deckCardId}
                        highlighted={isHighlighted}
                        animateReveal={justOpenedBooster}
                        onHoverValue={setHoveredValue}
                        onSelect={() =>
                          setSelectedBoosterId(
                            selectedBoosterId === item.deckCardId
                              ? null
                              : item.deckCardId,
                          )
                        }
                      />
                    );
                  })}
                </div>

                {selectedBoosterId && selectedHandId && previewEval && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-900">
                    Aperçu après échange : <strong>{previewEval.label}</strong>
                  </div>
                )}

                {resolveMutation.isError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {(resolveMutation.error as Error).message}
                  </p>
                )}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={
                      !selectedBoosterId ||
                      !selectedHandId ||
                      resolveMutation.isPending
                    }
                    onClick={() =>
                      resolveMutation.mutate({
                        cycleId: cycle.id,
                        keepBoosterCardId: selectedBoosterId,
                        discardHandCardId: selectedHandId,
                      })
                    }
                    className="rounded-xl bg-mm-action px-5 py-2.5 text-xs font-bold text-white hover:bg-mm-action-hover disabled:opacity-40 transition"
                  >
                    Confirmer l’échange
                  </button>
                  <button
                    type="button"
                    disabled={resolveMutation.isPending}
                    onClick={() =>
                      resolveMutation.mutate({
                        cycleId: cycle.id,
                        keepBoosterCardId: null,
                        discardHandCardId: null,
                      })
                    }
                    className="rounded-xl border border-mm-stroke bg-white px-5 py-2.5 text-xs font-bold text-mm-secondary hover:bg-mm-sand transition"
                  >
                    Passer et défausser
                  </button>
                </div>
              </div>
            )}

            {booster?.status === 'resolved' && (
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-6 text-center text-sm text-stone-600">
                Booster du Jour {cycle.currentDay} terminé ! Reviens demain pour
                découvrir la prochaine carte commune.
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
