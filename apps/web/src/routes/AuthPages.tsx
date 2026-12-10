import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CARD_THEMES,
  CARD_THEME_LABELS,
  type CardTheme,
} from '@mm-poker/game-engine';
import { api } from '../lib/api';

export const LoginPage = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const loginMutation = useMutation({
    mutationFn: api.login,
    onSuccess: async () => {
      await qc.invalidateQueries();
      navigate({ to: '/play' });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    loginMutation.mutate({ email, password });
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-stone-200 bg-white p-8 shadow-xs">
      <h1 className="text-2xl font-black text-stone-900">Connexion</h1>
      <p className="mt-1 text-sm text-stone-600">
        Rejoins ta table MM Poker en cours.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-stone-600">
            Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="prenom@mon-marche.fr"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-stone-600">
            Mot de passe
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        {loginMutation.isError && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {(loginMutation.error as Error).message}
          </p>
        )}

        <button
          type="submit"
          disabled={loginMutation.isPending}
          className="w-full rounded-xl bg-mm-action py-2.5 text-sm font-bold text-white hover:bg-mm-action-hover disabled:opacity-50 transition"
        >
          {loginMutation.isPending ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-stone-600">
        Pas encore de compte ?{' '}
        <Link to="/register" className="font-bold text-emerald-700 hover:underline">
          Créer un compte
        </Link>
      </p>
    </div>
  );
}

export const RegisterPage = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cardTheme, setCardTheme] = useState<CardTheme>('classic');

  const registerMutation = useMutation({
    mutationFn: api.register,
    onSuccess: async () => {
      await qc.invalidateQueries();
      navigate({ to: '/play' });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    registerMutation.mutate({ displayName, email, password, cardTheme });
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-stone-200 bg-white p-8 shadow-xs">
      <h1 className="text-2xl font-black text-stone-900">Créer un compte</h1>
      <p className="mt-1 text-sm text-stone-600">
        Tu entreras automatiquement au lancement du prochain cycle.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-stone-600">
            Pseudo affiché
          </label>
          <input
            type="text"
            required
            minLength={2}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Clément"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-stone-600">
            Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="prenom@mon-marche.fr"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-stone-600">
            Mot de passe (6 car. min)
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-stone-600">
            Thème de cartes préféré
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {CARD_THEMES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setCardTheme(t)}
                className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                  cardTheme === t
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {CARD_THEME_LABELS[t]}
              </button>
            ))}
          </div>
        </div>

        {registerMutation.isError && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {(registerMutation.error as Error).message}
          </p>
        )}

        <button
          type="submit"
          disabled={registerMutation.isPending}
          className="w-full rounded-xl bg-mm-action py-2.5 text-sm font-bold text-white hover:bg-mm-action-hover disabled:opacity-50 transition"
        >
          {registerMutation.isPending ? 'Création…' : 'S’inscrire et jouer'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-stone-600">
        Déjà inscrit ?{' '}
        <Link to="/login" className="font-bold text-emerald-700 hover:underline">
          Se connecter
        </Link>
      </p>
    </div>
  );
}
