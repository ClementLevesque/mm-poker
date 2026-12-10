import { useRef, useState, type ChangeEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CARD_THEMES,
  CARD_THEME_LABELS,
  type CardTheme,
} from '@mm-poker/game-engine';
import { api } from '../lib/api';
import { GameCard, type DisplayCard } from '../components/GameCard';
import { UserAvatar } from '../components/UserAvatar';

const resizeImageToSquareDataUrl = (file: File, size = 256): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire ce fichier'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Image invalide'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas indisponible'));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
};

const PREVIEW_CARDS: DisplayCard[] = [
  {
    card: {
      id: 'preview-1',
      isJoker: false,
      category: 'legumes',
      value: 12,
      productName: 'La Carotte BIO',
    },
    subcategory: 'Légumes BIO',
    description: 'Saveur douce avec une légère note sucrée, croquante à souhait.',
    labels: ['BIO', 'Origine France'],
  },
  {
    card: {
      id: 'preview-2',
      isJoker: false,
      category: 'boucherie',
      value: 13,
      productName: 'Chapon fermier des Landes',
    },
    subcategory: 'Volailles',
    description: 'Chair fondante, juteuse, au goût riche et beurré.',
    labels: ['Label Rouge', 'Fermier'],
  },
  {
    card: {
      id: 'preview-3',
      isJoker: true,
      productName: 'Joker du Marché',
    },
    labels: ['Wildcard'],
  },
];

export const ProfilePage = () => {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: api.profile,
    retry: false,
  });

  const themeMutation = useMutation({
    mutationFn: (cardTheme: CardTheme) => api.updateTheme(cardTheme),
    onSuccess: () => qc.invalidateQueries(),
  });

  const avatarMutation = useMutation({
    mutationFn: (avatarUrl: string | null) => api.updateAvatar(avatarUrl),
    onSuccess: () => {
      setUploadError(null);
      qc.invalidateQueries();
    },
    onError: (err) => setUploadError((err as Error).message),
  });

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Merci de sélectionner une image (PNG, JPG ou WebP).');
      return;
    }
    try {
      const dataUrl = await resizeImageToSquareDataUrl(file, 256);
      avatarMutation.mutate(dataUrl);
    } catch (err) {
      setUploadError((err as Error).message);
    }
  };

  if (profileQuery.isPending) {
    return <p className="text-sm text-stone-500">Chargement du profil…</p>;
  }
  if (profileQuery.isError || !profileQuery.data) {
    return (
      <p className="text-sm text-stone-600">
        Connecte-toi pour accéder à ton profil et ta salle des trophées.
      </p>
    );
  }

  const { user, trophies = [], badges } = profileQuery.data;
  const unlockedBadgesCount = badges.filter((b) => Boolean(b.earnedAt)).length;

  return (
    <div className="space-y-8 pb-16">
      <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-5">
          <UserAvatar
            src={user.avatarUrl}
            name={user.displayName}
            size="lg"
            className="border-2 border-mm-action/40 shadow-xs"
          />
          <div className="flex-1 min-w-48">
            <h1 className="text-2xl font-black text-stone-900">
              {user.displayName}
            </h1>
            <p className="text-sm text-stone-500">{user.email}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={avatarMutation.isPending}
                className="rounded-lg bg-mm-action px-3.5 py-1.5 text-xs font-bold text-white hover:bg-mm-action-hover disabled:opacity-50 transition"
              >
                {avatarMutation.isPending
                  ? 'Envoi…'
                  : 'Changer ma photo de profil'}
              </button>
              {user.avatarUrl && (
                <button
                  type="button"
                  onClick={() => avatarMutation.mutate(null)}
                  disabled={avatarMutation.isPending}
                  className="rounded-lg border border-mm-stroke bg-mm-cream px-3 py-1.5 text-xs font-semibold text-mm-secondary hover:bg-mm-sand transition"
                >
                  Remettre M. Miam
                </button>
              )}
            </div>
            {uploadError && (
              <p className="mt-2 text-xs font-medium text-mm-gift">
                {uploadError}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Mon thème de cartes
          </h2>
          <div className="flex flex-wrap gap-2">
            {CARD_THEMES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => themeMutation.mutate(t)}
                disabled={themeMutation.isPending}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  user.cardTheme === t
                    ? 'bg-mm-action text-white shadow-xs'
                    : 'bg-mm-sand text-mm-forest hover:bg-mm-mint'
                }`}
              >
                {CARD_THEME_LABELS[t]}
              </button>
            ))}
          </div>

          <div className="pt-3 flex flex-wrap gap-4">
            {PREVIEW_CARDS.map((item) => (
              <GameCard
                key={item.card.id}
                item={item}
                theme={user.cardTheme}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 1. Salle des Trophées (victoires de compétitions uniquement) */}
      <section className="rounded-2xl border-2 border-mm-party/80 bg-mm-promo-light p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-mm-forest">
              🏆 Salle des trophées
            </h2>
            <p className="text-xs text-mm-secondary">
              Un trophée par compétition remportée (1re place uniquement).
            </p>
          </div>
          <span className="rounded-full bg-mm-promo px-3 py-1 text-xs font-black text-mm-forest">
            🏆 {trophies.length} {trophies.length > 1 ? 'victoires' : 'victoire'}
          </span>
        </div>

        {trophies.length === 0 ? (
          <div className="rounded-xl border border-dashed border-amber-300 bg-white/70 p-6 text-center text-sm text-stone-500">
            Aucun trophée remporté pour le moment. Termine 1er d’une compétition
            pour décrocher un trophée !
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {trophies.map((t) => (
              <Link
                key={t.competitionId}
                to="/competitions/$competitionId"
                params={{ competitionId: String(t.competitionId) }}
                className="rounded-xl border border-amber-400 bg-amber-50 p-4 transition hover:scale-[1.01]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">🏆</span>
                  <span className="text-xs font-black uppercase text-amber-900">
                    Vainqueur • {t.totalPoints} pts
                  </span>
                </div>
                <div className="mt-2 font-bold text-sm text-stone-900">
                  {t.competitionName}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 2. Badges (succès et hauts faits conservés) */}
      <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-stone-900">🏅 Badges</h2>
            <p className="text-xs text-stone-600">
              Succès cosmétiques débloqués au fil des cycles (sans impact sur le
              score).
            </p>
          </div>
          <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-bold text-stone-700">
            {unlockedBadgesCount} / {badges.length} débloqués
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {badges.map((b) => {
            const unlocked = Boolean(b.earnedAt);
            return (
              <div
                key={b.id}
                className={`rounded-xl border p-4 ${
                  unlocked
                    ? 'border-indigo-300 bg-indigo-50/70'
                    : 'border-stone-200 bg-stone-50 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-stone-900">
                    {unlocked ? '🏅 ' : '🔒 '}
                    {b.name}
                  </span>
                  {unlocked && (
                    <span className="text-[10px] font-bold uppercase text-indigo-800">
                      Débloqué
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-stone-600">{b.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
