# ElectroPro — Gestion de Magasin d'Électroménager

Application complète de gestion pour un magasin d'électroménager (Tlemcen), construite en
**React 18 + TypeScript + Vite** et connectée à **Supabase** (PostgreSQL + Auth).
Interface bilingue **Français / Arabe (RTL)**, identité visuelle « acier · bleu électrique ·
ambre voltage », animations Framer Motion.

L'application est **local-first** : elle fonctionne même hors connexion (état persisté
localement via Zustand) et synchronise Supabase en arrière-plan.

## Démarrage

Le plus simple — double-cliquer sur le raccourci **ElectroPro** du Bureau
(ou `run-electropro.bat` à la racine du projet).

En ligne de commande :

```bash
npm install
npm run dev      # http://localhost:5173
```

Autres scripts :

```bash
npm run build      # build de production (tsc + vite)
npm run preview    # prévisualiser le build
npm run typecheck  # vérification des types
npm run svg-to-ico # régénère electropro.ico depuis public/favicon.svg
```

Pour (re)créer le raccourci du Bureau : lancer `create_shortcut.bat`.

## Base de données — installation Supabase

1. Ouvrir le projet Supabase → **SQL Editor** → *New query*
2. Coller **`electropro_supabase.sql`** en entier, puis *Run*
3. Le script crée les tables, les vues, les fonctions RPC (une par action de bouton),
   la sécurité par ligne (RLS), **et les comptes de connexion**.

La connexion est configurée dans `.env` :

```
VITE_SUPABASE_URL=https://gkvwppmxxkadpjgqzbhk.supabase.co
VITE_SUPABASE_ANON_KEY=…
```

## Connexion

Les comptes sont créés dans la table d'authentification Supabase par le script SQL et
sont utilisables immédiatement (e-mail **ou** nom d'utilisateur) :

| Rôle | Identifiant | Mot de passe | Accès |
|---|---|---|---|
| Administrateur | `admin@electropro.dz` / `admin` | `ElectroPro@2026` | Tous les modules |
| Caissier | `caissier@electropro.dz` / `caissier` | `Caisse@2026` | POS, ventes, clients, versements |
| Vendeur | `vendeur@electropro.dz` / `vendeur` | `Vente@2026` | POS, ventes, stock (lecture) |
| Magasinier | `magasinier@electropro.dz` / `magasinier` | `Stock@2026` | Stock, achats, fournisseurs |

> Changez ces mots de passe depuis **Paramètres → Mon Compte** après la première connexion.

Si aucun administrateur n'existe encore, l'écran de connexion propose de **créer le compte
Admin** : il est enregistré dans Supabase Auth en même temps que localement.

## Modules

Tableau de bord · Gestion de Stock · Achats · Point de Vente (POS) · Ventes · Clients ·
Fournisseurs · Employés · Dépenses · Caisse · Rapports · Paramètres.

### Vente par facilité (paiement en mensualités)

- Au **Point de Vente**, une fois un client sélectionné et un reste à payer, l'option
  **« Activer la vente par facilité »** apparaît.
- On choisit le **nombre de mensualités** et la **date de la 1ʳᵉ échéance** ; l'échéancier
  est généré puis **la date et le montant de chaque mois restent modifiables** ligne par
  ligne. La vente n'est validée que si le total de l'échéancier égale le reste à payer.
- L'acompte encaissé au comptoir est enregistré comme premier versement et ne fait pas
  partie de l'échéancier.

### Alertes de paiement

- Le **tableau de bord** affiche deux panneaux — *Échéances en retard* et *Échéances à
  venir (30 j)* — plus un indicateur **« Mensualités à encaisser »**.
- La **cloche de notifications** de l'en-tête liste les mêmes échéances (retard, aujourd'hui,
  sous 30 jours) avec le montant restant.
- Les cartes de la page **Clients** portent un badge *En retard* / *Échéance proche*.

### Versements (fiche Client)

Bouton **Paiements** sur chaque carte client :

- solde du client (total achats / total versé / reste à payer) ;
- **échéanciers** de chaque vente par facilité, avec statut par mois et bouton d'encaissement ;
- **historique des versements** : date, **heure**, facture, mode de paiement, montant ;
- **créer** un versement (montant + date + heure + mode + description), **modifier**,
  **supprimer** ;
- **imprimer l'historique** (relevé A4 avec en-tête du magasin, totaux, échéanciers et
  zones de signature).

### Dates d'expiration

Suivi optionnel par produit, avec alertes « bientôt expiré » (≤ 30 j) et « expiré » sur le
tableau de bord et dans la cloche de notifications.

## Stack

React Router v6 · Zustand (persist) · Supabase JS · React Hook Form + Zod · Recharts ·
Framer Motion · date-fns · lucide-react · react-hot-toast · JsBarcode · react-to-print ·
TailwindCSS.

## Structure

```
electropro_supabase.sql   schéma complet + comptes de connexion (à exécuter dans Supabase)
run-electropro.bat        lanceur Windows
create_shortcut.bat/.vbs  création du raccourci Bureau
electropro.ico            icône de l'application
src/
├── i18n/          traductions FR/AR + hook useTranslation
├── store/         stores Zustand (auth, products, sales, ...) + sync Supabase
├── data/          valeurs initiales
├── types/         interfaces TypeScript (dont Installment / InstallmentPlan)
├── components/    layout (sidebar, header) + ui + shared (barcode, impression, paiement)
├── pages/         une page par module de la sidebar
└── utils/         supabase.ts · api.ts (accès données) · installments.ts (facilités)
                   calculations.ts · helpers.ts · sync.ts · export.ts
```

## Notes

- **Design** : jetons Tailwind `steel-*` (acier/navy), `volt` (ambre), `eco` (vert), `alert`
  (rouge) — définis dans `tailwind.config.js` et `src/index.css`.
- **Sauvegarde / Restauration** : Paramètres → Base de Données (export/import JSON).
- **Impression** : factures d'achat/vente, relevés de versements et rapports A4 avec
  en-tête du magasin (NIF/NIS/RC).
- **Codes-barres** : génération EAN-13 + impression depuis la fiche produit.
- Pour repartir de zéro localement : vider le `localStorage` (clés `electropro-*`).
- Le dossier `server/` contient l'ancienne API locale Express ; il n'est plus utilisé
  depuis le passage à Supabase.
