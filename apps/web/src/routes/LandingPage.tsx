import { Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export const LandingPage = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: api.me,
    retry: false,
  });

  const demoInitMutation = useMutation({
    mutationFn: api.demoInit,
    onSuccess: async () => {
      await qc.invalidateQueries();
      navigate({ to: '/play' });
    },
  });

  const isLoggedIn = Boolean(meQuery.data?.user);
  const demoMode = Boolean(meQuery.data?.demoMode);

  return (
    <div className="relative min-h-screen overflow-hidden bg-mm-forest text-white flex flex-col justify-between">
      {/* Arcade poker table radial glow using mon-marche.fr greens */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(66, 142, 76, 0.55), rgba(0, 51, 1, 0.92) 60%, #002401 100%)',
        }}
      />
      {/* Subtle casino grid pattern */}
      <div
        className="pointer-events-none absolute inset-0 opacity-12"
        style={{
          backgroundImage:
            'radial-gradient(#FDDC68 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      <header className="relative z-10 mx-auto w-full max-w-6xl px-6 py-5 flex items-center justify-between">
        <img
          src="/logo/large-white.png"
          alt="mon-marche.fr"
          className="h-5 object-contain"
        />
        <div className="flex items-center gap-4 text-sm">
          <Link
            to="/rules"
            className="font-semibold text-mm-mint hover:text-mm-promo transition"
          >
            Règles du jeu
          </Link>
          {isLoggedIn ? (
            <Link
              to="/play"
              className="rounded-full bg-white/10 border border-mm-label/40 px-4 py-1.5 font-semibold hover:bg-white/20 transition"
            >
              {meQuery.data?.user?.displayName}
            </Link>
          ) : (
            <Link
              to="/login"
              className="rounded-full bg-white/10 border border-mm-label/40 px-4 py-1.5 font-semibold hover:bg-white/20 transition"
            >
              Connexion
            </Link>
          )}
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-4xl px-6 py-12 text-center flex flex-col items-center">
        {/* Decorative fanned cards */}
        <div className="mb-8 flex items-center justify-center -space-x-6 select-none">
          {[
            { icon: '🍓', val: 'R', rot: '-rotate-12', bg: 'bg-mm-cream text-fuchsia-700 border-mm-stroke' },
            { icon: '🥕', val: 'R', rot: '-rotate-6', bg: 'bg-mm-cream text-mm-action border-mm-stroke' },
            { icon: '🃏', val: '★', rot: 'rotate-0 scale-110 z-10', bg: 'bg-mm-promo-light text-mm-forest border-mm-promo' },
            { icon: '🥩', val: 'A', rot: 'rotate-6', bg: 'bg-mm-cream text-red-700 border-mm-stroke' },
            { icon: '🐟', val: 'A', rot: 'rotate-12', bg: 'bg-mm-cream text-sky-700 border-mm-stroke' },
          ].map((c, idx) => (
            <div
              key={idx}
              className={`h-28 w-20 rounded-xl border-2 shadow-2xl flex flex-col items-center justify-between p-2 font-black ${c.rot} ${c.bg}`}
            >
              <span className="self-start text-sm leading-none">{c.val}</span>
              <span className="text-3xl">{c.icon}</span>
              <span className="self-end text-sm leading-none rotate-180">{c.val}</span>
            </div>
          ))}
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-mm-promo/50 bg-mm-promo/15 px-4 py-1 text-xs font-bold uppercase tracking-[0.2em] text-mm-promo">
          2 min / jour • 5 rayons • 100 % gratuit
        </span>

        <h1 className="mt-5 text-6xl sm:text-7xl font-black tracking-tight text-mm-cream drop-shadow-[0_6px_24px_rgba(253,220,104,0.3)]">
          MM <span className="text-mm-promo">POKER</span>
        </h1>

        <p className="mt-4 max-w-xl text-base sm:text-lg text-mm-mint/95 leading-relaxed">
          Ouvre ton booster chaque jour, compose la meilleure main de produits
          du marché avec les 5 cartes communes et grimpe sur le podium de la
          compétition.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <Link
            to={isLoggedIn ? '/play' : '/login'}
            className="group relative inline-flex items-center gap-3 rounded-2xl bg-mm-promo px-10 py-4 text-xl font-black uppercase tracking-wider text-mm-forest shadow-[0_0_40px_rgba(253,220,104,0.45)] hover:bg-mm-party hover:scale-[1.03] active:scale-[0.99] transition"
          >
            <span>Jouer</span>
            <span className="text-2xl transition-transform group-hover:translate-x-1">
              ▶
            </span>
          </Link>

          {demoMode && (
            <button
              type="button"
              onClick={() => demoInitMutation.mutate()}
              disabled={demoInitMutation.isPending}
              className="rounded-2xl border-2 border-mm-label/60 bg-mm-action/80 px-6 py-4 text-sm font-bold uppercase tracking-wider text-white hover:bg-mm-action-hover transition"
            >
              {demoInitMutation.isPending
                ? 'Lancement…'
                : 'Lancer une démo (15 joueurs)'}
            </button>
          )}
        </div>
      </main>

      <footer className="relative z-10 pb-16 pt-4 text-center text-xs text-mm-mint/70">
        Fruits • Légumes • Boissons • Boucherie • Marée — 3 thèmes de cartes au choix
      </footer>
    </div>
  );
}
