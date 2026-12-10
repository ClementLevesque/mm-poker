import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { CATEGORY_LABELS, type Category } from '@mm-poker/game-engine';
import { api, type HydratedDeckCard } from '../lib/api';
import { UserAvatar } from '../components/UserAvatar';

const CAT_BADGE: Record<Category, { icon: string; cls: string }> = {
  fruits: { icon: '🍓', cls: 'border-fuchsia-300 bg-fuchsia-50 text-fuchsia-900' },
  legumes: { icon: '🥕', cls: 'border-emerald-300 bg-emerald-50 text-emerald-900' },
  boissons: { icon: '🍹', cls: 'border-amber-300 bg-amber-50 text-amber-900' },
  boucherie: { icon: '🥩', cls: 'border-red-300 bg-red-50 text-red-900' },
  maree: { icon: '🐟', cls: 'border-sky-300 bg-sky-50 text-sky-900' },
};

const formatRankShort = (value: number): string => {
  if (value === 13) return 'A ⭐';
  if (value === 12) return 'R 👑';
  if (value === 11) return 'D 👸';
  if (value === 10) return 'V ⚔️';
  return String(value + 1);
};

const MiniCardChip = ({ item }: { item: HydratedDeckCard }) => {
  const isJoker = item.card.isJoker;
  const catStyle = isJoker ? null : CAT_BADGE[item.card.category];

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 shadow-2xs ${
        isJoker
          ? 'border-amber-400 bg-amber-100 text-amber-950'
          : catStyle!.cls
      }`}
      title={
        isJoker
          ? 'Joker du Marché'
          : `${item.card.productName ?? 'Produit'} (${CATEGORY_LABELS[item.card.category]})`
      }
    >
      {item.imageUrl ? (
        <img
          src={item.imageUrl}
          alt={item.card.productName ?? 'Produit'}
          className="h-8 w-8 rounded-lg object-cover border border-black/10 shrink-0"
        />
      ) : (
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/80 text-base shrink-0">
          {isJoker ? '🃏' : catStyle!.icon}
        </span>
      )}
      <div className="leading-tight min-w-0">
        <div className="flex items-center gap-1 text-xs font-black">
          <span>{isJoker ? '★ Joker' : formatRankShort(item.card.value)}</span>
          {!isJoker && <span>{catStyle!.icon}</span>}
        </div>
        <div className="max-w-28 truncate text-[10px] font-medium opacity-80">
          {item.card.productName ?? 'Produit'}
        </div>
      </div>
    </div>
  );
};

export const CompetitionsPage = () => {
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
          Consulte l’historique de chaque compétition, le classement cumulé et
          toutes les mains jouées sur chaque cycle terminé.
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
                      className="rounded-xl bg-mm-action px-4 py-2 text-xs font-bold text-white hover:bg-mm-action-hover transition"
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
                      ? 'Podium & Mains →'
                      : 'Classement & Historique →'}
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

export const CompetitionDetailPage = ({
  competitionId,
}: {
  competitionId: number;
}) => {
  const [selectedTab, setSelectedTab] = useState<'overall' | number>('overall');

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

  const { competition, leaderboardUnlocked, leaderboard, cyclesHistory } =
    detailQuery.data;

  const selectedCycle =
    selectedTab === 'overall'
      ? null
      : (cyclesHistory.find((c) => c.cycleNumber === selectedTab) ??
        cyclesHistory[cyclesHistory.length - 1] ??
        null);

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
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
          <p className="text-xs text-stone-500">
            {cyclesHistory.length}/{competition.cyclesCount} cycle(s) terminé(s)
            {competition.status === 'active'
              ? ' • Les mains du cycle en cours restent secrètes jusqu’à sa clôture'
              : ' • Compétition clôturée'}
          </p>
        </div>
      </div>

      {!leaderboardUnlocked ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 space-y-2">
          <h2 className="text-base font-bold text-amber-900">
            Aucun cycle terminé pour le moment
          </h2>
          <p className="text-sm text-amber-800">
            Le classement et les mains finales de chaque joueur apparaîtront ici
            dès la clôture du Cycle 1.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Tabs: Overall + each completed cycle */}
          <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
            <button
              type="button"
              onClick={() => setSelectedTab('overall')}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                selectedTab === 'overall'
                  ? 'bg-mm-action text-white shadow-xs'
                  : 'bg-mm-sand text-mm-forest hover:bg-mm-mint'
              }`}
            >
              🏆 Classement général
            </button>
            {cyclesHistory.map((c) => (
              <button
                key={c.cycleId}
                type="button"
                onClick={() => setSelectedTab(c.cycleNumber)}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  selectedTab === c.cycleNumber
                    ? 'bg-mm-action text-white shadow-xs'
                    : 'bg-mm-sand text-mm-forest hover:bg-mm-mint'
                }`}
              >
                Cycle {c.cycleNumber} — Mains & Classement
              </button>
            ))}
          </div>

          {selectedTab === 'overall' ? (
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
                    <div className="flex flex-col items-center">
                      <div className="relative">
                        <UserAvatar
                          src={entry.avatarUrl}
                          name={entry.displayName}
                          size="md"
                          className="h-14 w-14 border-2 border-mm-party"
                        />
                        <span className="absolute -bottom-1 -right-1 text-lg">
                          {entry.rank === 1 ? '🏆' : entry.rank === 2 ? '🥈' : '🥉'}
                        </span>
                      </div>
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

              {/* Full cumulative table */}
              <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                    <tr>
                      <th className="px-4 py-3">Rang</th>
                      <th className="px-4 py-3">Joueur</th>
                      <th className="px-4 py-3">Détail par cycle</th>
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
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              src={row.avatarUrl}
                              name={row.displayName}
                              size="sm"
                            />
                            <span>{row.displayName}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-stone-600">
                          {row.cycles
                            .map(
                              (c) =>
                                `C${c.cycleNumber}: ${c.handLabel} (+${c.points})`,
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
          ) : (
            selectedCycle && (
              <div className="space-y-5">
                {/* Community cards of this cycle */}
                <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    5 cartes communes du Cycle {selectedCycle.cycleNumber}
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {selectedCycle.communityCards.map((card) => (
                      <MiniCardChip key={card.deckCardId} item={card} />
                    ))}
                  </div>
                </section>

                {/* Every player's final hand & rank */}
                <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                      <tr>
                        <th className="px-4 py-3">Rang</th>
                        <th className="px-4 py-3">Joueur</th>
                        <th className="px-4 py-3">Cartes privées finales</th>
                        <th className="px-4 py-3">Combinaison</th>
                        <th className="px-4 py-3 text-right">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {selectedCycle.standings.map((row) => (
                        <tr key={row.userId}>
                          <td className="px-4 py-3 font-black text-stone-700">
                            #{row.position}
                          </td>
                          <td className="px-4 py-3 font-semibold text-stone-900">
                            <div className="flex items-center gap-2.5">
                              <UserAvatar
                                src={row.avatarUrl}
                                name={row.displayName}
                                size="sm"
                              />
                              <span>{row.displayName}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-2">
                              {row.privateCards.map((card) => (
                                <MiniCardChip
                                  key={card.deckCardId}
                                  item={card}
                                />
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-bold text-indigo-700">
                            {row.handLabel}
                          </td>
                          <td className="px-4 py-3 text-right font-black text-emerald-700">
                            +{row.points} pts
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
