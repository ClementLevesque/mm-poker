import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

export function CompetitionsPage() {
  const meQuery = useQuery({ queryKey: ['me'], queryFn: api.me });
  const compsQuery = useQuery({
    queryKey: ['competitions'],
    queryFn: api.competitions,
    enabled: Boolean(meQuery.data?.user),
  });

  if (!meQuery.data?.user) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center">
        <p className="text-sm text-stone-600">
          Connecte-toi pour consulter les compétitions.
        </p>
        <Link
          to="/login"
          className="mt-4 inline-block rounded-xl bg-emerald-700 px-5 py-2 text-sm font-bold text-white"
        >
          Connexion
        </Link>
      </div>
    );
  }

  if (compsQuery.isPending) {
    return <p className="text-sm text-stone-500">Chargement des compétitions…</p>;
  }

  const list = compsQuery.data?.competitions ?? [];

  return (
    <div className="space-y-6 pb-16">
      <div>
        <h1 className="text-2xl font-black text-stone-900">
          Compétitions & Classements
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Tant qu’une compétition est en cours, seuls tes propres points de
          cycles sont affichés. Le classement global est révélé à la clôture.
        </p>
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          Aucune compétition pour le moment.
        </div>
      ) : (
        <div className="grid gap-4">
          {list.map((comp) => (
            <div
              key={comp.id}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-stone-900">
                      {comp.name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        comp.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : comp.status === 'completed'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {comp.status === 'active'
                        ? `En cours • Cycle ${comp.activeCycleNumber}/${comp.cyclesCount} (J${comp.activeCycleDay})`
                        : comp.status === 'completed'
                          ? 'Terminée'
                          : 'Brouillon'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    Tes points cumulés : <strong>{comp.myTotalPoints} pts</strong> ({comp.completedCyclesCount}/{comp.cyclesCount} cycles résolus)
                  </p>
                </div>

                <div className="flex gap-2">
                  {comp.status === 'active' && (
                    <Link
                      to="/play/$competitionId"
                      params={{ competitionId: String(comp.id) }}
                      className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      Jouer cette table
                    </Link>
                  )}
                  <Link
                    to="/competitions/$competitionId"
                    params={{ competitionId: String(comp.id) }}
                    className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                  >
                    {comp.status === 'completed'
                      ? 'Voir le podium →'
                      : 'Mes résultats'}
                  </Link>
                </div>
              </div>

              {comp.myCycles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {comp.myCycles.map((c) => (
                    <div
                      key={c.cycleId}
                      className="rounded-lg bg-stone-50 border border-stone-200 px-3 py-1.5 text-xs"
                    >
                      <span className="font-bold text-stone-700">
                        Cycle {c.cycleNumber} :
                      </span>{' '}
                      {c.handLabel ? (
                        <>
                          {c.handLabel} —{' '}
                          <strong className="text-emerald-700">
                            +{c.points} pts
                          </strong>
                        </>
                      ) : (
                        <span className="text-stone-400">Non participé</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CompetitionDetailPage({
  competitionId,
}: {
  competitionId: number;
}) {
  const detailQuery = useQuery({
    queryKey: ['competition', competitionId],
    queryFn: () => api.competitionDetail(competitionId),
  });

  if (detailQuery.isPending) {
    return <p className="text-sm text-stone-500">Chargement…</p>;
  }
  if (detailQuery.isError || !detailQuery.data) {
    return (
      <p className="text-sm text-rose-600">
        Impossible de charger cette compétition.
      </p>
    );
  }

  const { competition, leaderboardUnlocked, leaderboard, myResults = [] } =
    detailQuery.data;

  return (
    <div className="space-y-6 pb-16">
      <div className="flex items-center justify-between">
        <div>
          <Link
            to="/competitions"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            ← Retour aux compétitions
          </Link>
          <h1 className="mt-1 text-2xl font-black text-stone-900">
            {competition.name}
          </h1>
        </div>
      </div>

      {!leaderboardUnlocked ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 space-y-3">
          <h2 className="text-base font-bold text-amber-900">
            Classement secret jusqu’à la fin de la compétition
          </h2>
          <p className="text-sm text-amber-800">
            Pour préserver le suspense, le classement général et les mains des
            autres joueurs seront révélés à la clôture du dernier cycle.
          </p>
          {myResults.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <div className="text-xs font-bold uppercase text-amber-900">
                Tes cycles terminés :
              </div>
              {myResults.map((r) => (
                <div
                  key={r.cycleNumber}
                  className="rounded-lg bg-white px-3 py-2 text-xs font-medium text-stone-800 border border-amber-200"
                >
                  Cycle {r.cycleNumber} : <strong>{r.handLabel}</strong> →{' '}
                  <strong className="text-emerald-700">+{r.points} pts</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top 3 Podium */}
          <div className="grid gap-4 sm:grid-cols-3">
            {leaderboard.slice(0, 3).map((entry) => (
              <div
                key={entry.userId}
                className={`rounded-2xl border p-5 text-center shadow-xs ${
                  entry.rank === 1
                    ? 'border-amber-400 bg-amber-50'
                    : 'border-stone-200 bg-white'
                }`}
              >
                <div className="text-3xl">
                  {entry.rank === 1 ? '🏆' : entry.rank === 2 ? '🥈' : '🥉'}
                </div>
                <div className="mt-2 text-xs font-bold uppercase text-stone-500">
                  #{entry.rank}
                </div>
                <div className="text-lg font-black text-stone-900">
                  {entry.displayName}
                </div>
                <div className="mt-1 text-xl font-black text-emerald-700">
                  {entry.totalPoints} pts
                </div>
              </div>
            ))}
          </div>

          {/* Full table */}
          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Rang</th>
                  <th className="px-4 py-3">Joueur</th>
                  <th className="px-4 py-3">Détail des cycles</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {leaderboard.map((row) => (
                  <tr key={row.userId}>
                    <td className="px-4 py-3 font-black text-stone-700">
                      #{row.rank}
                    </td>
                    <td className="px-4 py-3 font-semibold text-stone-900">
                      {row.displayName}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {row.cycles
                        .map(
                          (c) => `C${c.cycleNumber}: ${c.handLabel} (+${c.points})`,
                        )
                        .join(' • ')}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-emerald-700">
                      {row.totalPoints} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
