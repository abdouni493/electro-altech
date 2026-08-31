# ElectroPro — Gestion de Magasin d'Électroménager

Application complète de gestion pour un magasin d'électroménager, construite en
**React 18 + TypeScript + Vite**. Interface bilingue **Français / Arabe (RTL)**, identité
visuelle « acier · bleu électrique · ambre voltage », animations Framer Motion.

> ## 🧪 Build de démonstration — aucune base de données
>
> Cette version tourne **entièrement dans le navigateur** : pas de Supabase, pas d'API,
> pas de serveur, aucun appel réseau. Toutes les interfaces sont alimentées par le jeu de
> **données constantes** de `src/data/initialData.ts`, chargé au démarrage dans les stores
> Zustand puis conservé dans le `localStorage` du navigateur.
>
> Ce qui est modifié pendant une session (produit ajouté, versement encaissé, employé
> créé…) reste donc dans ce navigateur uniquement, et le badge **Mode démo** de l'en-tête
> permet de tout remettre à l'état initial en un clic.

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

Aucune variable d'environnement n'est nécessaire : il n'y a rien à configurer.

## Connexion

### Accès démo en un clic

L'écran de connexion affiche en premier le bouton **« Accès Démo Admin »** : il ouvre
l'application avec le compte administrateur de démonstration (toutes les permissions),
sans rien saisir. C'est la façon la plus rapide d'atteindre les douze interfaces.

### Comptes de démonstration

Les mêmes identifiants fonctionnent aussi dans le formulaire de connexion (e-mail **ou**
nom d'utilisateur) — ils servent à tester le système de permissions :

| Compte          | Identifiant             | Mot de passe | Permissions                                   |
| --------------- | ----------------------- | ------------ | --------------------------------------------- |
| Administrateur  | `admin@electropro.dz`   | `demo1234`   | Toutes                                        |
| Vendeur         | `vendeur@electropro.dz` | `demo1234`   | Stock (lecture), POS, Ventes, Clients          |
| Caissier        | `caisse@electropro.dz`  | `demo1234`   | POS, Ventes (encaissement), Caisse             |

Ces mots de passe sont volontairement publics : ils n'ouvrent qu'un jeu de données fictif
stocké dans le navigateur, jamais un système réel.

### Comptes employés

Toujours créés depuis l'application : **Employés** → fiche employé → activer *Compte de
connexion*, puis régler les permissions module par module (voir · créer · modifier ·
supprimer · imprimer · encaisser). Le compte est immédiatement utilisable sur l'écran de
connexion. Le bouton **« Créer un compte Admin »** de l'écran de connexion reste
disponible et crée, lui aussi, un compte local.

## Jeu de données de test

`src/data/initialData.ts` couvre chaque écran, avec des dates recalculées à chaque
ouverture **par rapport au jour courant** — le tableau de bord, les rapports et les
alertes ne sont donc jamais vides :

| Interface     | Contenu de démonstration                                                                |
| ------------- | --------------------------------------------------------------------------------------- |
| Stock         | 14 produits, 6 catégories, 7 marques — dont 3 en rupture/seuil et 2 avec péremption      |
| Achats        | 5 factures fournisseurs : une réglée, deux partielles, une impayée                        |
| Ventes / POS  | 8 ventes : comptant, partielles, impayée, vente de passage, 2 ventes par facilité         |
| Clients       | 6 clients, avec dettes, versements et échéanciers                                         |
| Fournisseurs  | 4 fournisseurs avec soldes                                                                |
| Employés      | 5 employés (mensuel / journalier), acomptes, absences, salaires payés, 1 archivé          |
| Dépenses      | 6 dépenses réparties sur deux mois                                                        |
| Caisse        | 6 mouvements (fond de caisse, apports, versements banque)                                 |
| Paramètres    | En-tête magasin complet (NIF · NIS · RC · Article) pour l'impression                      |

Les alertes sont provoquées volontairement : un produit périmé, un autre expirant sous
18 jours, trois lignes de stock sous le seuil, une mensualité **en retard de 12 jours** et
une autre **à échéance sous 4 jours**.

### Réinitialiser

Badge **Mode démo** de l'en-tête → *Réinitialiser*. Les clés `electropro-demo-*` du
`localStorage` sont vidées et la page rechargée sur le jeu de données d'origine.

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

React Router v6 · Zustand (persist) · React Hook Form + Zod · Recharts · Framer Motion ·
date-fns · lucide-react · react-hot-toast · JsBarcode · react-to-print · TailwindCSS.

## Structure

```
run-electropro.bat        lanceur Windows
create_shortcut.bat/.vbs  création du raccourci Bureau
electropro.ico            icône de l'application
src/
├── i18n/          traductions FR/AR + hook useTranslation
├── store/         stores Zustand (auth, products, sales, ...) — état local uniquement
├── data/          initialData.ts : tout le jeu de données constant + comptes démo
├── types/         interfaces TypeScript (dont Installment / InstallmentPlan)
├── components/    layout (sidebar, header, badge démo) + ui + shared (barcode,
│                  impression, paiement)
├── pages/         une page par module de la sidebar
└── utils/         installments.ts (facilités) · calculations.ts · helpers.ts ·
                   useMediaQuery.ts · export.ts
```

## Persistance

Chaque store Zustand écrit son état sous une clé `electropro-demo-*` du `localStorage` :

```
electropro-demo-auth        electropro-demo-purchases   electropro-demo-caisse
electropro-demo-products    electropro-demo-sales       electropro-demo-settings
electropro-demo-clients     electropro-demo-workers
electropro-demo-suppliers   electropro-demo-expenses
```

La langue choisie est stockée à part, sous `electropro-lang` : c'est une préférence
d'affichage, pas une donnée de démonstration, et la réinitialisation ne la touche pas.

Au premier chargement — clé absente — le store part du jeu de données constant. Ensuite,
c'est la copie du navigateur qui est relue, ce qui permet de dérouler un scénario complet
(vente → versement → rapport) sans rien perdre au rechargement.

## Notes

- **Design** : jetons Tailwind `steel-*` (acier/navy), `volt` (ambre), `eco` (vert), `alert`
  (rouge) — définis dans `tailwind.config.js` et `src/index.css`.
- **Sauvegarde / Restauration** : Paramètres → Base de Données (export/import JSON).
- **Impression** : factures d'achat/vente, relevés de versements et rapports A4 avec
  en-tête du magasin (NIF/NIS/RC).
- **Codes-barres** : génération EAN-13 + impression depuis la fiche produit.
- Pour repartir de zéro : badge **Mode démo** → *Réinitialiser*, ou vider les clés
  `electropro-demo-*` du `localStorage`.
