import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COMMUNITY_CARDS_COUNT, evaluateHand } from '@mm-poker/game-engine';
import { api } from '../lib/api';
import { GameCard } from '../components/GameCard';

function CardBack({ day }: { day: number }) {
  return (
    <div className="w-52 aspect-[2.5/3.5] rounded-2xl border-2 border-emerald-700/60 bg-gradient-to-br from-emerald-900 via-emerald-950 to-stone-950 p-3 shadow-md flex flex-col items-center justify-center text-center text-emerald-200 select-none">
      <span className="text-3xl opacity-80">🃏</span>
      <span className="mt-3 text-xs font-black uppercase tracking-widest text-amber-300">
        MM Poker
      </span>
      <span className="mt-1 text-[11px] text-emerald-300/70">
        Révélée au Jour {day}
      </span>
    </div>
  );
}

export function PlayPage({ competitionId }: { competitionId?: number }) {
  const qc = useQueryClient();
  const [selectedBoosterId, setSelectedBoosterId] = useState<number | null>(null);
  const [selectedHandId, setSelectedHandId] = useState<number | null>(null);

  const meQuery = useQuery({ queryKey: ['me'], queryFn: api.me });
  const playQuery = useQuery({
    queryKey: ['play', competitionId ?? 'default'],
    queryFn: () => api.play(competitionId),
    enabled: Boolean(meQuery.data?.user),
  });

  const openMutation = useMutation({
    mutationFn: (cycleId: number) => api.openBooster(cycleId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['play'] }),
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
  if (!state?.competition || !state.cycle) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center space-y-3">
        <h1 className="text-xl font-bold text-stone-900">
          Aucune compétition active pour le moment
        </h1>
        <p className="text-sm text-stone-600">
          Consulte les résultats des compétitions terminées ou lance une partie
          depuis le Mode Démo / l’Admin.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            to="/competitions"
            className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white"
          >
            Voir les compétitions
          </Link>
        </div>
      </div>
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

  return (
    <div className="space-y-8 pb-16">
      {/* Status banner */}
      <section className="rounded-2xl bg-emerald-950 text-white p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-amber-300">
            {competition.name}
          </span>
          <h1 className="mt-1 text-2xl font-black">
            Cycle {cycle.cycleNumber}/{competition.cyclesCount} — Jour{' '}
            {cycle.currentDay}/5
          </h1>
          <p className="mt-1 text-xs text-emerald-200/80">
            {cycle.participantsCount} joueurs en lice • Sabot K={cycle.kFactor} •{' '}
            {cycle.deckRemaining} cartes restantes dans la pioche commune
          </p>
        </div>

        {state.currentEvaluation && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Ta main actuelle
            </div>
            <div className="text-lg font-black text-white">
              {state.currentEvaluation.label}
            </div>
          </div>
        )}
      </section>

      {!state.isParticipating && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Tu t’es inscrit pendant ce cycle : tu rejoindras automatiquement la
          table au lancement du prochain cycle. En attendant, tu peux consulter
          tes badges dans ton profil.
        </div>
      )}

      {/* 5 Community cards */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
          Cartes communes ({communityCards.length}/{COMMUNITY_CARDS_COUNT} révélées)
        </h2>
        <div className="flex flex-wrap gap-3">
          {Array.from({ length: COMMUNITY_CARDS_COUNT }, (_, idx) => {
            const revealed = communityCards.find((c) => c.revealedDay === idx + 1);
            return revealed ? (
              <GameCard key={revealed.deckCardId} item={revealed} theme={theme} />
            ) : (
              <CardBack key={`hidden-${idx + 1}`} day={idx + 1} />
            );
          })}
        </div>
      </section>

      {/* Player's 2 private cards + Daily Booster */}
      {state.isParticipating && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Tes 2 cartes privées (visibles uniquement par toi)
              </h2>
              {booster?.status === 'opened' && (
                <span className="text-xs font-semibold text-emerald-700">
                  Clique une carte à remplacer
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-3">
              {handCards.map((item) => {
                const isSelected = selectedHandId === item.deckCardId;
                return (
                  <div
                    key={item.deckCardId}
                    onClick={() => {
                      if (booster?.status === 'opened') {
                        setSelectedHandId(isSelected ? null : item.deckCardId);
                      }
                    }}
                    className={`rounded-2xl transition ${
                      booster?.status === 'opened' ? 'cursor-pointer' : ''
                    } ${isSelected ? 'ring-4 ring-rose-500 scale-[1.02]' : ''}`}
                  >
                    <GameCard item={item} theme={theme} />
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Booster du Jour {cycle.currentDay}
            </h2>

            {booster?.status === 'available' && (
              <div className="rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 p-8 text-center space-y-3">
                <p className="text-sm text-stone-700">
                  Pioche 2 nouvelles cartes dans le sabot commun et remplace
                  éventuellement l’une de tes cartes privées.
                </p>
                <button
                  type="button"
                  onClick={() => openMutation.mutate(cycle.id)}
                  disabled={openMutation.isPending}
                  className="rounded-xl bg-amber-400 px-6 py-3 text-sm font-black uppercase tracking-wider text-stone-950 shadow-sm hover:bg-amber-300 disabled:opacity-50"
                >
                  {openMutation.isPending
                    ? 'Ouverture…'
                    : 'Ouvrir mon booster (2 cartes)'}
                </button>
              </div>
            )}

            {booster?.status === 'opened' && (
              <div className="space-y-4">
                <p className="text-xs text-stone-600">
                  Sélectionne <strong>1 carte du booster</strong> puis{' '}
                  <strong>1 carte de ta main</strong> pour l’échanger, ou
                  passe pour défausser le booster.
                </p>
                <div className="flex flex-wrap gap-3">
                  {booster.cards.map((item) => {
                    const isSelected = selectedBoosterId === item.deckCardId;
                    return (
                      <div
                        key={item.deckCardId}
                        onClick={() =>
                          setSelectedBoosterId(isSelected ? null : item.deckCardId)
                        }
                        className={`cursor-pointer rounded-2xl transition ${
                          isSelected ? 'ring-4 ring-emerald-500 scale-[1.02]' : ''
                        }`}
                      >
                        <GameCard item={item} theme={theme} />
                      </div>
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
                    className="rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-40"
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
                    className="rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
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
