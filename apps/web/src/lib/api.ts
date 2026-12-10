import type { Card, CardTheme, Category, EvaluatedHand } from '@mm-poker/game-engine';

export interface SafeUser {
  id: number;
  email: string;
  displayName: string;
  role: 'player' | 'admin';
  cardTheme: CardTheme;
  avatarUrl: string | null;
  isBot: boolean;
}

export interface MeResponse {
  user: SafeUser | null;
  demoMode: boolean;
}

export interface HydratedDeckCard {
  deckCardId: number;
  card: Card;
  imageUrl: string | null;
  subcategory: string | null;
  description: string | null;
  labels: string[];
  categoryColor: string | null;
  categoryLogoUrl: string | null;
  revealedDay: number | null;
}

export interface PlayState {
  competition: {
    id: number;
    name: string;
    cyclesCount: number;
    status: 'draft' | 'active' | 'completed';
  } | null;
  cycle: {
    id: number;
    competitionId: number;
    cycleNumber: number;
    kFactor: number;
    currentDay: number;
    status: 'upcoming' | 'active' | 'completed';
    participantsCount: number;
    deckRemaining: number;
  } | null;
  isParticipating?: boolean;
  communityCards?: HydratedDeckCard[];
  handCards?: HydratedDeckCard[];
  currentEvaluation?: EvaluatedHand | null;
  booster?: {
    status: 'available' | 'opened' | 'resolved';
    cards: HydratedDeckCard[];
  };
  lastCompletedCycle?: {
    cycleId: number;
    cycleNumber: number;
    handLabel: string;
    points: number;
    position: number;
    participantsCount: number;
    myTotalPoints: number;
    competitionCompleted: boolean;
  } | null;
}

export interface CompetitionListItem {
  id: number;
  name: string;
  cyclesCount: number;
  status: 'draft' | 'active' | 'completed';
  activeCycleNumber: number | null;
  activeCycleDay: number | null;
  completedCyclesCount: number;
  myTotalPoints: number;
  myCycles: Array<{
    cycleId: number;
    cycleNumber: number;
    handLabel: string | null;
    points: number | null;
  }>;
}

export interface CycleHistoryEntry {
  cycleId: number;
  cycleNumber: number;
  resolvedAt: string | null;
  communityCards: HydratedDeckCard[];
  standings: Array<{
    userId: number;
    displayName: string;
    avatarUrl: string | null;
    isBot: boolean;
    position: number;
    handLabel: string;
    points: number;
    privateCards: HydratedDeckCard[];
  }>;
}

export interface CompetitionDetailResponse {
  competition: {
    id: number;
    name: string;
    cyclesCount: number;
    status: 'draft' | 'active' | 'completed';
  };
  leaderboardUnlocked: boolean;
  leaderboard: Array<{
    rank: number;
    userId: number;
    displayName: string;
    avatarUrl: string | null;
    isBot: boolean;
    totalPoints: number;
    cycles: Array<{
      cycleNumber: number;
      handLabel: string;
      position: number;
      points: number;
    }>;
  }>;
  cyclesHistory: CycleHistoryEntry[];
}

export interface ProfileResponse {
  user: SafeUser;
  trophies: Array<{
    competitionId: number;
    competitionName: string;
    totalPoints: number;
    endedAt: string | null;
  }>;
  badges: Array<{
    id: number;
    code: string;
    name: string;
    description: string;
    earnedAt: string | null;
  }>;
}

export interface AdminOverviewResponse {
  categories: Array<{
    id: Category;
    name: string;
    imageUrl: string | null;
    logoUrl: string | null;
    color: string | null;
  }>;
  competitions: Array<{
    id: number;
    name: string;
    cyclesCount: number;
    status: 'draft' | 'active' | 'completed';
  }>;
  productCounts: Array<{ categoryId: Category; count: number }>;
  userCounts: Array<{ isBot: boolean; count: number }>;
}

export interface DemoStateResponse {
  humans: Array<{
    id: number;
    email: string;
    displayName: string;
    role: 'player' | 'admin';
    cardTheme: CardTheme;
    avatarUrl: string | null;
  }>;
  botCount: number;
  activeCycle: {
    id: number;
    competitionId: number;
    cycleNumber: number;
    currentDay: number;
    status: string;
  } | null;
}

const request = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  const headers: Record<string, string> = {};
  if (init?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: {
      ...headers,
      ...(init?.headers as Record<string, string> | undefined),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? `Erreur HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  me: () => request<MeResponse>('/api/auth/me'),
  login: (body: { email: string; password: string }) =>
    request<{ user: SafeUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  register: (body: {
    email: string;
    displayName: string;
    password: string;
    cardTheme: CardTheme;
  }) =>
    request<{ user: SafeUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  updateTheme: (cardTheme: CardTheme) =>
    request<{ user: SafeUser }>('/api/profile/theme', {
      method: 'PATCH',
      body: JSON.stringify({ cardTheme }),
    }),
  updateAvatar: (avatarUrl: string | null) =>
    request<{ user: SafeUser }>('/api/profile/avatar', {
      method: 'PATCH',
      body: JSON.stringify({ avatarUrl }),
    }),
  play: (competitionId?: number) =>
    request<PlayState>(competitionId ? `/api/play/${competitionId}` : '/api/play'),
  openBooster: (cycleId: number) =>
    request<{ cards: HydratedDeckCard[] }>(`/api/play/${cycleId}/booster/open`, {
      method: 'POST',
    }),
  resolveBooster: (
    cycleId: number,
    body: { keepBoosterCardId?: number | null; discardHandCardId?: number | null },
  ) =>
    request<{ ok: boolean }>(`/api/play/${cycleId}/booster/resolve`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  competitions: () => request<{ competitions: CompetitionListItem[] }>('/api/competitions'),
  competitionDetail: (id: number) =>
    request<CompetitionDetailResponse>(`/api/competitions/${id}`),
  profile: () => request<ProfileResponse>('/api/profile'),
  adminOverview: () => request<AdminOverviewResponse>('/api/admin/overview'),
  createCompetition: (body: {
    name: string;
    cyclesCount: number;
    startImmediately: boolean;
  }) =>
    request<{ competition: { id: number } }>('/api/admin/competitions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  demoState: () => request<DemoStateResponse>('/api/demo/state'),
  demoInit: () => request<{ ok: boolean }>('/api/demo/init', { method: 'POST' }),
  demoSwitch: (userId: number) =>
    request<{ user: SafeUser }>('/api/demo/switch', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  demoNextDay: () =>
    request<{ action: string; competitionCompleted?: boolean }>('/api/demo/next-day', {
      method: 'POST',
    }),
};
