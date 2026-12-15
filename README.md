# Embalia – Gestion des Commandes

Application web complète de gestion des commandes pour l'entreprise d'emballage **Embalia**, construite avec React, Tailwind CSS, Express et SQLite (`node:sqlite`).

## Fonctionnalités principales

- **Authentification & Backoffice Utilisateurs** : Page de connexion sécurisée (e-mail et mot de passe chiffré `scrypt`), configuration initiale du compte administrateur et gestion des utilisateurs (`Admin`, `Gestionnaire`, `Production`).
- **Tableau de bord en temps réel** : Total commandes, En attente, En production, Terminées et Total des ventes (DH).
- **Nouvelle commande** : Client, Téléphone / WhatsApp, Produit (`Sac papier`, `Sac plastique`, `Boîte`, `Autre`), Quantité, Prix unitaire (DH), calcul automatique du Total et du Reste à payer avec option d'ajustement manuel.
- **Gestion des commandes** : Recherche instantanée par client ou téléphone, filtre par statut, changement rapide de statut, détails complets, modification, suppression et export CSV.
- **Persistance SQLite** : Sauvegarde locale permanente dans `data/embalia.db` (schéma dans `db/schema.sql`).

## Prérequis

- Node.js **v22.5+** (inclut `node:sqlite` nativement, aucune compilation C++ requise)

## Installation et lancement en local

```bash
npm install
cp .env.example .env
npm run dev
```

L'application est disponible sur `http://localhost:3000`.
