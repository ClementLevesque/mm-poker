import { useQuery } from '@tanstack/react-query';
import {
  CATEGORY_LABELS,
  evaluateHand,
  type Card,
} from '@mm-poker/game-engine';

const DEMO_CARDS: Card[] = [
  { id: 'c1', isJoker: false, category: 'fruits', value: 12, productName: 'Fraise Gariguette' },
  { id: 'c2', isJoker: false, category: 'legumes', value: 12, productName: 'Tomate Cœur de Bœuf' },
  { id: 'c3', isJoker: false, category: 'boissons', value: 8, productName: 'Cidre Brut Fermier' },
  { id: 'c4', isJoker: false, category: 'boucherie', value: 8, productName: 'Magret de Canard' },
  { id: 'c5', isJoker: false, category: 'maree', value: 13, productName: 'Noix de Saint-Jacques' },
  { id: 'c6', isJoker: false, category: 'fruits', value: 5, productName: 'Clémentine Corse' },
  { id: 'c7', isJoker: true, productName: 'Joker du Marché' },
];

export function HomePage() {
  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const res = await fetch('/api/health');
      if (!res.ok) throw new Error('API indisponible');
      return (await res.json()) as { status: string; demoMode: boolean };
    },
    retry: false,
  });

  const evaluation = evaluateHand(DEMO_CARDS);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <h1 className="text-2xl font-bold text-stone-900">
          Bienvenue sur mm-poker
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          Le socle monorepo est prêt : moteur de jeu partagé, backend Fastify +
          Drizzle/PostgreSQL et frontend React + TanStack.
        </p>

        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-700">
            Moteur partagé actif : {evaluation.label}
          </span>
          <span className="rounded-full bg-stone-100 px-3 py-1 font-medium text-stone-700">
            API :{' '}
            {healthQuery.isPending
              ? 'vérification…'
              : healthQuery.isError
                ? 'hors ligne (lance npm run dev)'
                : `en ligne${healthQuery.data.demoMode ? ' (mode démo)' : ''}`}
          </span>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-500">
          Aperçu de main évaluée par @mm-poker/game-engine
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-7">
          {DEMO_CARDS.map((card) => (
            <div
              key={card.id}
              className={`rounded-xl border p-3 shadow-xs ${
                card.isJoker
                  ? 'border-amber-300 bg-amber-50'
                  : 'border-stone-200 bg-white'
              }`}
            >
              <div className="text-xs font-medium text-stone-500">
                {card.isJoker ? 'Joker' : CATEGORY_LABELS[card.category]}
              </div>
              <div className="mt-1 text-2xl font-bold text-stone-900">
                {card.isJoker ? '★' : card.value}
              </div>
              <div className="mt-2 text-xs text-stone-700 line-clamp-2">
                {card.productName}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
