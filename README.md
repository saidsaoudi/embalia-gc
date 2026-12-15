# Embalia – Gestion des Commandes

Application web complète de gestion des commandes pour l'entreprise d'emballage **Embalia**, construite avec React, Tailwind CSS, Express et Neon Postgres.

## Fonctionnalités principales

- **Authentification & Backoffice Utilisateurs** : Page de connexion sécurisée (e-mail et mot de passe chiffré `scrypt`), configuration initiale du compte administrateur et gestion des utilisateurs (`Admin`, `Gestionnaire`, `Production`).
- **Tableau de bord en temps réel** : Total commandes, En attente, En production, Terminées et Total des ventes (DH).
- **Nouvelle commande** : Client, Téléphone / WhatsApp, Produit (`Sac papier`, `Sac plastique`, `Boîte`, `Autre`), Quantité, Prix unitaire (DH), calcul automatique du Total et du Reste à payer avec option d'ajustement manuel.
- **Gestion des commandes** : Recherche instantanée par client ou téléphone, filtre par statut, changement rapide de statut, détails complets, modification, suppression et export CSV.
- **Persistance Postgres** : Les commandes, utilisateurs et paramètres sont enregistrés dans Neon Postgres (schéma dans `db/schema.sql`).

## Prérequis

- Node.js **v22+**
- Une base de données Neon Postgres

## Installation et lancement en local

```bash
npm install
npm run dev
```

Set `DATABASE_URL` in `.env` to the connection string from your Neon project before starting the server. `SESSION_SECRET` is optional; when omitted, a stable signing key is stored in Postgres.

The application creates its schema and initial demo orders automatically on startup. The SQL schema is also available in `db/schema.sql`.
Existing records from a local SQLite database are not imported automatically.

## Déploiement sur Vercel

The `api/[...path].ts` function forwards API requests to the Express application. Add `DATABASE_URL` and, preferably, a stable `SESSION_SECRET` to the Vercel project's environment variables, then redeploy. The local SQLite database is not used by the Vercel deployment.
