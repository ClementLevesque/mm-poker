import {
  Link,
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  useRouterState,
} from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './lib/api';
import { DemoBar } from './components/DemoBar';
import { UserAvatar } from './components/UserAvatar';
import { LandingPage } from './routes/LandingPage';
import { LoginPage, RegisterPage } from './routes/AuthPages';
import { PlayPage } from './routes/PlayPage';
import {
  CompetitionDetailPage,
  CompetitionsPage,
} from './routes/CompetitionsPage';
import { ProfilePage } from './routes/ProfilePage';
import { RulesPage } from './routes/RulesPage';
import { AdminPage } from './routes/AdminPage';

const RootLayout = () => {
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const meQuery = useQuery({ queryKey: ['me'], queryFn: api.me, retry: false });

  const logoutMutation = useMutation({
    mutationFn: api.logout,
    onSuccess: () => qc.invalidateQueries(),
  });

  const user = meQuery.data?.user ?? null;
  const demoMode = Boolean(meQuery.data?.demoMode);
  const isLanding = pathname === '/';

  if (isLanding) {
    return (
      <>
        <Outlet />
        {demoMode && <DemoBar currentUserId={user?.id} />}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-mm-cream text-mm-forest">
      <header className="bg-mm-forest text-white shadow-sm sticky top-0 z-30">
        <div className="mx-auto max-w-6xl px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5">
              <img
                src="/logo/large-white.png"
                alt="mon-marche.fr"
                className="h-5 object-contain"
              />
              <span className="rounded-md bg-mm-promo px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-mm-forest">
                Poker
              </span>
            </Link>
            <nav className="flex items-center gap-4 text-sm font-semibold text-mm-mint/90">
              <Link
                to="/play"
                className="hover:text-mm-promo [&.active]:text-mm-promo transition"
              >
                Ma table
              </Link>
              <Link
                to="/competitions"
                className="hover:text-mm-promo [&.active]:text-mm-promo transition"
              >
                Compétitions
              </Link>
              <Link
                to="/profile"
                className="hover:text-mm-promo [&.active]:text-mm-promo transition"
              >
                Profil & Trophées
              </Link>
              <Link
                to="/rules"
                className="hover:text-mm-promo [&.active]:text-mm-promo transition"
              >
                Règles
              </Link>
              {(user?.role === 'admin' || demoMode) && (
                <Link
                  to="/admin"
                  className="hover:text-mm-promo [&.active]:text-mm-promo transition"
                >
                  Admin
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {user ? (
              <>
                <Link
                  to="/profile"
                  className="flex items-center gap-2 hover:opacity-90 transition"
                >
                  <UserAvatar
                    src={user.avatarUrl}
                    name={user.displayName}
                    size="sm"
                    className="border-mm-promo/70"
                  />
                  <span className="font-semibold text-mm-cream">
                    {user.displayName}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => logoutMutation.mutate()}
                  className="rounded-lg border border-mm-label/40 bg-white/10 px-2.5 py-1 font-semibold text-mm-cream hover:bg-white/20 transition"
                >
                  Déconnexion
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="rounded-lg bg-mm-promo px-3.5 py-1.5 font-bold text-mm-forest hover:bg-mm-party transition"
              >
                Connexion
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <Outlet />
      </main>

      {demoMode && <DemoBar currentUserId={user?.id} />}
    </div>
  );
}

const rootRoute = createRootRoute({ component: RootLayout });

const landingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: LandingPage,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
});

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/register',
  component: RegisterPage,
});

const playRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/play',
  component: () => <PlayPage />,
});

const playCompetitionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/play/$competitionId',
  component: () => {
    const { competitionId } = playCompetitionRoute.useParams();
    return <PlayPage competitionId={Number(competitionId)} />;
  },
});

const competitionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/competitions',
  component: CompetitionsPage,
});

const competitionDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/competitions/$competitionId',
  component: () => {
    const { competitionId } = competitionDetailRoute.useParams();
    return <CompetitionDetailPage competitionId={Number(competitionId)} />;
  },
});

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile',
  component: ProfilePage,
});

const rulesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/rules',
  component: RulesPage,
});

const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin',
  component: AdminPage,
});

const routeTree = rootRoute.addChildren([
  landingRoute,
  loginRoute,
  registerRoute,
  playRoute,
  playCompetitionRoute,
  competitionsRoute,
  competitionDetailRoute,
  profileRoute,
  rulesRoute,
  adminRoute,
]);

export const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
