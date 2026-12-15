# Cidolfus — application v2

Main courante numérique du poste C2 (CDACO / CCS Dakar). React + Vite + TanStack Query + Neon (Postgres, Better Auth, Data API).
Conception : `../docs/03-conception/`. Règles de code : `CLAUDE.md`.

```bash
npm ci
npm run dev     # sans .env.local : mode démo
npm run check   # typecheck + lint + tests
```

Mode démo, écran Connexion : tout matricule passe, sauf `000000` (mot de passe refusé) et `999999` (compte en attente).
