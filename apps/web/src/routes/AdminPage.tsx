import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export const AdminPage = () => {
  const qc = useQueryClient();
  const [name, setName] = useState('Tournoi du Marché');
  const [cyclesCount, setCyclesCount] = useState(4);

  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: api.adminOverview,
    retry: false,
  });

  const createMutation = useMutation({
    mutationFn: api.createCompetition,
    onSuccess: () => {
      qc.invalidateQueries();
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate({ name, cyclesCount, startImmediately: true });
  };

  if (overviewQuery.isPending) {
    return <p className="text-sm text-stone-500">Chargement…</p>;
  }
  if (overviewQuery.isError || !overviewQuery.data) {
    return (
      <p className="text-sm text-rose-600">
        Accès réservé aux administrateurs.
      </p>
    );
  }

  const { categories, productCounts, userCounts, competitions } =
    overviewQuery.data;

  const countForCat = (id: string) =>
    productCounts.find((p) => p.categoryId === id)?.count ?? 0;

  return (
    <div className="space-y-8 pb-16">
      <h1 className="text-2xl font-black text-stone-900">Administration</h1>

      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-stone-900">
          Lancer une nouvelle compétition
        </h2>
        <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-48">
            <label className="block text-xs font-semibold uppercase text-stone-500">
              Nom
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="w-28">
            <label className="block text-xs font-semibold uppercase text-stone-500">
              Cycles
            </label>
            <input
              type="number"
              min={1}
              max={8}
              value={cyclesCount}
              onChange={(e) => setCyclesCount(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-xl bg-mm-action px-5 py-2.5 text-sm font-bold text-white hover:bg-mm-action-hover disabled:opacity-50 transition"
          >
            Créer et démarrer
          </button>
        </form>
        {createMutation.isError && (
          <p className="text-xs text-rose-600">
            {(createMutation.error as Error).message}
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-stone-900">
          Catégories & Catalogue produits
        </h2>
        <div className="grid gap-3 sm:grid-cols-5">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="rounded-xl border border-stone-200 p-3 space-y-1"
            >
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-3 w-3 rounded-full"
                  style={{ backgroundColor: cat.color ?? '#999' }}
                />
                <span className="font-bold text-sm">{cat.name}</span>
              </div>
              <div className="text-xs text-stone-500">
                {countForCat(cat.id)} produits actifs
              </div>
            </div>
          ))}
        </div>
        <div className="text-xs text-stone-500">
          Joueurs inscrits :{' '}
          {userCounts
            .map((u) => `${u.count} ${u.isBot ? 'bots' : 'humains'}`)
            .join(' • ')}
          {' — '}
          {competitions.length} compétition(s) au total.
        </div>
      </section>
    </div>
  );
}
