# mm-poker

Jeu de cartes hebdomadaire interne autour des produits **mon-marche.fr**.
Voir [RULES.md](./RULES.md) pour le détail complet des règles.

## Architecture (monorepo npm workspaces)

```text
mm-poker/
├── packages/
│   └── game-engine/   # Moteur de jeu TypeScript pur partagé (front + back)
├── apps/
│   ├── api/           # Backend Node.js (Fastify + Drizzle ORM + PostgreSQL)
│   └── web/           # Frontend React + TypeScript (Vite + TanStack Router + TanStack Query)
└── docker-compose.yml # PostgreSQL 16 local
```

## Démarrage rapide en local

```bash
cp .env.example .env
npm install
npm run db:up          # Démarre PostgreSQL en local
npm run db:push        # Applique le schéma Drizzle
npm run dev            # Lance l'API (:3001) et le front (:5173)
```

## Commandes utiles

- `npm test` : lance les tests unitaires du moteur de jeu (`@mm-poker/game-engine`)
- `npm run typecheck` : vérifie le typage TypeScript de tous les workspaces
- `npm run build` : compile le moteur de jeu, l'API et le front
