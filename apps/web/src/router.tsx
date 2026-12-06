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

function RootLayout() {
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
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-200 bg-white sticky top-0 z-30">
        <div className="mx-auto max-w-6xl px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="text-lg font-black tracking-tight text-emerald-800"
            >
              MM <span className="text-amber-500">POKER</span>
            </Link>
            <nav className="flex items-center gap-4 text-sm font-semibold text-stone-600">
              <Link
                to="/play"
                className="hover:text-emerald-700 [&.active]:text-emerald-700"
              >
                Ma table
              </Link>
              <Link
                to="/competitions"
                className="hover:text-emerald-700 [&.active]:text-emerald-700"
              >
                Compétitions
              </Link>
              <Link
                to="/profile"
                className="hover:text-emerald-700 [&.active]:text-emerald-700"
              >
                Profil & Trophées
              </Link>
              <Link
                to="/rules"
                className="hover:text-emerald-700 [&.active]:text-emerald-700"
              >
                Règles
              </Link>
              {(user?.role === 'admin' || demoMode) && (
                <Link
                  to="/admin"
                  className="hover:text-emerald-700 [&.active]:text-emerald-700"
                >
                  Admin
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {user ? (
              <>
                <span className="font-semibold text-stone-700">
                  {user.displayName}
                </span>
                <button
                  type="button"
                  onClick={() => logoutMutation.mutate()}
                  className="rounded-lg border border-stone-200 px-2.5 py-1 font-semibold text-stone-600 hover:bg-stone-50"
                >
                  Déconnexion
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white"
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
