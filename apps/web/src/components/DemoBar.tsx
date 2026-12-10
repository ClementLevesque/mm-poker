import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { UserAvatar } from './UserAvatar';

export const DemoBar = ({ currentUserId }: { currentUserId?: number }) => {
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
    <div className="fixed bottom-0 inset-x-0 z-50 border-t border-mm-promo/40 bg-mm-forest/95 text-mm-cream backdrop-blur px-4 py-2.5 shadow-2xl">
      <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="rounded bg-mm-coral px-2 py-0.5 font-black uppercase tracking-wider text-white">
            Mode Démo
          </span>
          {data?.activeCycle ? (
            <span className="text-mm-mint">
              Cycle {data.activeCycle.cycleNumber} • Jour {data.activeCycle.currentDay}/5 •{' '}
              {data.humans.length} humains + {data.botCount} bots
            </span>
          ) : (
            <span className="text-mm-label">Aucune partie démo active</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data?.humans.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => switchMutation.mutate(h.id)}
              disabled={switchMutation.isPending}
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold transition ${
                currentUserId === h.id
                  ? 'bg-mm-action text-white'
                  : 'bg-white/10 text-mm-cream hover:bg-white/20'
              }`}
            >
              <UserAvatar src={h.avatarUrl} name={h.displayName} size="xs" />
              <span>{h.displayName}</span>
            </button>
          ))}

          <span className="h-4 w-px bg-white/20 mx-1" />

          <button
            type="button"
            onClick={() => nextDayMutation.mutate()}
            disabled={!data?.activeCycle || nextDayMutation.isPending}
            className="rounded-md bg-mm-promo px-3 py-1 font-bold text-mm-forest hover:bg-mm-party disabled:opacity-40 transition"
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
            className="rounded-md border border-mm-label/40 bg-white/5 px-2.5 py-1 font-semibold text-mm-cream hover:bg-white/15 transition"
          >
            {initMutation.isPending ? 'Création…' : 'Init / Reset démo'}
          </button>
        </div>
      </div>
    </div>
  );
}
