import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CARD_THEMES,
  CARD_THEME_LABELS,
  type CardTheme,
} from '@mm-poker/game-engine';
import { api } from '../lib/api';
import { GameCard, type DisplayCard } from '../components/GameCard';

const PREVIEW_CARDS: DisplayCard[] = [
  {
    card: {
      id: 'preview-1',
      isJoker: false,
      category: 'legumes',
      value: 12,
      productName: 'La Carotte BIO',
    },
    subcategory: 'Légumes BIO',
    description: 'Saveur douce avec une légère note sucrée, croquante à souhait.',
    labels: ['BIO', 'Origine France'],
  },
  {
    card: {
      id: 'preview-2',
      isJoker: false,
      category: 'boucherie',
      value: 13,
      productName: 'Chapon fermier des Landes',
    },
    subcategory: 'Volailles',
    description: 'Chair fondante, juteuse, au goût riche et beurré.',
    labels: ['Label Rouge', 'Fermier'],
  },
  {
    card: {
      id: 'preview-3',
      isJoker: true,
      productName: 'Joker du Marché',
    },
    labels: ['Wildcard'],
  },
];

export function ProfilePage() {
  const qc = useQueryClient();
  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: api.profile,
    retry: false,
  });

  const themeMutation = useMutation({
    mutationFn: (cardTheme: CardTheme) => api.updateTheme(cardTheme),
    onSuccess: () => qc.invalidateQueries(),
  });

  if (profileQuery.isPending) {
    return <p className="text-sm text-stone-500">Chargement du profil…</p>;
  }
  if (profileQuery.isError || !profileQuery.data) {
    return (
      <p className="text-sm text-stone-600">
        Connecte-toi pour accéder à ton profil et ta salle des trophées.
      </p>
    );
  }

  const { user, badges } = profileQuery.data;

  return (
    <div className="space-y-8 pb-16">
      <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <h1 className="text-2xl font-black text-stone-900">
          {user.displayName}
        </h1>
        <p className="text-sm text-stone-500">{user.email}</p>

        <div className="mt-6 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Mon thème de cartes
          </h2>
          <div className="flex flex-wrap gap-2">
            {CARD_THEMES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => themeMutation.mutate(t)}
                disabled={themeMutation.isPending}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  user.cardTheme === t
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {CARD_THEME_LABELS[t]}
              </button>
            ))}
          </div>

          <div className="pt-3 flex flex-wrap gap-4">
            {PREVIEW_CARDS.map((item) => (
              <GameCard
                key={item.card.id}
                item={item}
                theme={user.cardTheme}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-4">
        <h2 className="text-lg font-bold text-stone-900">
          Salle des trophées & Badges
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {badges.map((b) => {
            const unlocked = Boolean(b.earnedAt);
            return (
              <div
                key={b.id}
                className={`rounded-xl border p-4 ${
                  unlocked
                    ? 'border-amber-300 bg-amber-50'
                    : 'border-stone-200 bg-stone-50 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-stone-900">
                    {unlocked ? '🏅 ' : '🔒 '}
                    {b.name}
                  </span>
                  {unlocked && (
                    <span className="text-[10px] font-bold uppercase text-amber-800">
                      Débloqué
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-stone-600">{b.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
