import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export function DemoBar({ currentUserId }: { currentUserId?: number }) {
  const qc = useQueryClient();

  const demoQuery = useQuery({
    queryKey: ['demo-state'],
    queryFn: api.demoState,
    retry: false,
  });

  const invalidateAll = () => qc.invalidateQueries();

  const initMutation = useMutation({
    mutationFn: api.demoInit,
    onSuccess: invalidateAll,
  });

  const switchMutation = useMutation({
    mutationFn: api.demoSwitch,
    onSuccess: invalidateAll,
  });

  const nextDayMutation = useMutation({
    mutationFn: api.demoNextDay,
    onSuccess: invalidateAll,
  });

  if (demoQuery.isError) return null;

  const data = demoQuery.data;

  return (
    <div className="fixed bottom-0 inset-x-0 z-50 border-t border-amber-500/40 bg-stone-950/95 text-stone-100 backdrop-blur px-4 py-2.5 shadow-2xl">
      <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="rounded bg-amber-400 px-2 py-0.5 font-black uppercase tracking-wider text-stone-950">
            Mode Démo
          </span>
          {data?.activeCycle ? (
            <span className="text-stone-300">
              Cycle {data.activeCycle.cycleNumber} • Jour {data.activeCycle.currentDay}/5 •{' '}
              {data.humans.length} humains + {data.botCount} bots
            </span>
          ) : (
            <span className="text-stone-400">Aucune partie démo active</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data?.humans.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => switchMutation.mutate(h.id)}
              disabled={switchMutation.isPending}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                currentUserId === h.id
                  ? 'bg-emerald-500 text-stone-950'
                  : 'bg-stone-800 text-stone-200 hover:bg-stone-700'
              }`}
            >
              {h.displayName}
            </button>
          ))}

          <span className="h-4 w-px bg-stone-700 mx-1" />

          <button
            type="button"
            onClick={() => nextDayMutation.mutate()}
            disabled={!data?.activeCycle || nextDayMutation.isPending}
            className="rounded-md bg-amber-400 px-3 py-1 font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-40"
          >
            {nextDayMutation.isPending
              ? 'Simulation…'
              : data?.activeCycle?.currentDay === 5
                ? 'Clôturer le cycle →'
                : 'Jour suivant →'}
          </button>

          <button
            type="button"
            onClick={() => initMutation.mutate()}
            disabled={initMutation.isPending}
            className="rounded-md border border-stone-600 bg-stone-900 px-2.5 py-1 font-semibold text-stone-200 hover:bg-stone-800"
          >
            {initMutation.isPending ? 'Création…' : 'Init / Reset démo'}
          </button>
        </div>
      </div>
    </div>
  );
}
