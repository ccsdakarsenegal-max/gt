# Raisu Starter — Admin (React + Vite)

Modèle de départ Raisu Labs pour les **apps de gestion derrière une connexion** (admin, back-office, dashboard).
Pour un site public avec SEO : utiliser Next.js, pas ce modèle. Le workflow complet est dans `~/.claude/CLAUDE.md`.

## Commandes
- `npm run dev` : serveur de dev · `npm run build` : build de prod
- `npm run check` : typecheck + lint + tests (doit passer avant tout commit)
- `npm run format` : Prettier

## Architecture (à respecter)
```
src/
  components/ui/   composants de base réutilisables (Button, Card, Skeleton, Loader, QueryState…)
  features/<domaine>/  composants propres à un domaine + leur `.Skeleton`
  services/        SEULS fichiers qui parlent à Neon ; lèvent une AppError via toAppError()
  hooks/           hooks TanStack Query par domaine + clés de cache (xxxKeys)
  pages/           une page = assemblage de hooks + QueryState + composants
  layouts/         structure (menu, en-tête)
  lib/             env, neon, queryClient, sentry, errors, motion, format, cn
```
- Flux obligatoire : **page → hook → service → Neon**. Jamais Neon dans un composant, jamais de fetch dans un `useEffect`.
- **Réutiliser avant de créer** : regarder `components/ui` et `features/` avant d'ajouter un composant.
- Nouveau domaine = copier `services/clients.service.ts` + `hooks/useClients.ts` + `features/clients/`.

## Chargement et états
- Tout écran de données passe par `<QueryState>` : chargement → erreur (+ Réessayer) → vide → données.
- Contenu en chargement = **Skeleton à la forme exacte** (`Composant.Skeleton`). Spinner (`Loader`) uniquement pour une action (bouton).
- Précharger au survol des liens (`hooks/usePrefetch.ts`). `staleTime` 30 s par défaut (`lib/queryClient.ts`).

## Design
- Couleurs, rayons, police : uniquement dans le bloc `@theme` de `src/index.css` (tokens). Classes : `bg-brand`, `text-text-muted`, `rounded-card`, `rounded-control`…
- Mobile-first (~390 px), accessibilité (labels, focus visible, contraste).

## Animations
- anime.js **v4 uniquement** : `import { animate, stagger } from 'animejs'`. Jamais `anime({ targets })`.
- Passer par `lib/motion.ts` (durées, easings, `prefersReducedMotion`).

## Erreurs, Sentry, sécurité
- `lib/errors.ts` : messages lisibles en français ; `reportError` envoie à Sentry (si `VITE_SENTRY_DSN`).
- Sentry masque emails/téléphones et n'envoie pas l'email ni l'IP de l'utilisateur.
- Tout `VITE_*` est public : jamais de clé secrète côté front. La sécurité des données = **RLS Postgres** (`auth.uid()`, migrations dans `db/migrations/`), à tester.
- Sans `.env.local`, l'app tourne en **mode démo** (données fictives dans les services).

## Tests
- Vitest + Testing Library. Un test par composant de base, par règle métier et par bug corrigé.
- Definition of Done : `npm run check` vert, revue faite, déployé en preview, validé par Sam.
