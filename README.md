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
3. Le script crée les tables, les vues, les fonctions RPC (une par action de bouton)
   et la sécurité par ligne (RLS). Il **ne crée aucun compte** : le premier
   administrateur est créé depuis l'écran de connexion (voir ci-dessous).

La connexion est configurée dans `.env` (modèle : `.env.example`) :

```
VITE_SUPABASE_URL=https://votre-projet.supabase.co
VITE_SUPABASE_ANON_KEY=…
```

## Connexion

### Premier démarrage — créer le compte Admin

Tant qu'aucun administrateur n'existe dans Supabase, l'écran de connexion affiche
**« Créer un compte Admin »**. Renseignez le formulaire : le compte est créé dans
Supabase Auth avec toutes les permissions, la session s'ouvre, et le bouton
**disparaît définitivement** — sur ce navigateur comme sur tous les autres, puisque la
visibilité dépend de `admin_exists()` côté Supabase et non d'un état local.

Le compte n'est jamais créé en local uniquement : si Supabase est injoignable, la
création échoue avec un message explicite et l'option reste proposée. Un administrateur
« fantôme » qui n'existerait que dans un navigateur masquerait le bouton alors que
personne ne pourrait se connecter ailleurs.

Ensuite, la connexion se fait par **e-mail ou nom d'utilisateur**.

> Aucun mot de passe n'est écrit dans ce dépôt : c'est voulu. N'ajoutez pas de compte de
> démonstration dans `electropro_supabase.sql`, le fichier est versionné et tout mot de
> passe y serait public.
>
> Les versions précédentes du script créaient quatre comptes de démo
> (`admin@electropro.dz`, `caissier@…`, `vendeur@…`, `magasinier@…`) dont les mots de
> passe étaient publiés ici. Si votre projet Supabase les contient encore, exécutez
> **`scripts/reset-demo-accounts.sql`** dans le SQL Editor pour les supprimer, puis
> créez votre administrateur depuis l'écran de connexion.

### Comptes employés

Ils sont créés depuis l'application, une fois connecté en administrateur :
**Employés** → fiche employé → activer *Compte de connexion*, puis régler les
permissions module par module (voir · créer · modifier · supprimer · imprimer ·
encaisser). Un employé ne peut pas créer de compte : `create_app_account` refuse tout
appel qui ne vient pas d'un administrateur connecté.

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
                   calculations.ts · helpers.ts · sync.ts (file d'attente) ·
                   useMediaQuery.ts · export.ts
```

## Synchronisation des données

L'application est *local-first* : l'état Zustand persisté est la copie de travail, Supabase
est la référence. Trois règles garantissent qu'aucune donnée n'est perdue.

1. **Toute écriture passe par une file d'attente persistée** (`localStorage`, clé
   `electropro-outbox`). Une écriture refusée — hors ligne, session expirée — y reste et est
   rejouée automatiquement (retour du réseau, retour sur l'onglet, toutes les 60 s, ou en
   cliquant l'indicateur du bandeau). Elle survit à un rechargement de la page.
2. **Une lecture ne supprime jamais des enregistrements locaux.** La RLS répond à une requête
   non authentifiée par une liste *vide* et non par une erreur : « le serveur n'a rien renvoyé »
   est donc traité comme « cet appareil détient la seule copie », et les lignes locales sont
   envoyées au serveur au lieu d'être écrasées.
3. **La session Supabase et le store d'authentification n'utilisent plus la même clé de
   stockage** (`electropro-sb-session` et `electropro-auth`). Elles s'écrasaient mutuellement :
   la session était détruite à chaque changement d'état, toutes les écritures étaient alors
   rejetées par la RLS et l'application vidait ses propres données au rechargement suivant.

L'indicateur nuage du bandeau indique en permanence si tout est enregistré, combien
d'écritures restent en attente, ou si la connexion est perdue.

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
