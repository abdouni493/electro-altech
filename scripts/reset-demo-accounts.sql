-- ============================================================================
-- ElectroPro — suppression des comptes de démonstration
--
-- À exécuter UNE FOIS dans Supabase → SQL Editor, sur un projet où une version
-- précédente de electropro_supabase.sql avait déjà créé les comptes de démo
-- (admin@electropro.dz, caissier@…, vendeur@…, magasinier@…). Leurs mots de
-- passe étaient écrits en clair dans le dépôt Git : n'importe qui pouvait donc
-- se connecter au magasin.
--
-- Après exécution, `admin_exists()` renvoie `false` et l'écran de connexion
-- affiche « Créer un compte Admin » : créez-y VOTRE administrateur, avec un
-- mot de passe qui n'a jamais été publié. Le bouton disparaît ensuite.
--
-- ⚠️  Ce script supprime ces quatre comptes de connexion et les trois fiches
--     employés de démonstration (w-caissier, w-vendeur, w-magasinier) ainsi que
--     leurs lignes liées en cascade (salaires, avances, absences).
--     Les produits, ventes, clients, achats… ne sont pas touchés.
--
--     Si vous avez déjà saisi de vraies données sur l'une de ces fiches
--     employés, retirez la ligne correspondante du `delete` plus bas.
-- ============================================================================

begin;

-- public.app_users.id est « references auth.users (id) on delete cascade » :
-- supprimer le compte d'authentification retire donc aussi le profil et ses
-- permissions. Rien d'autre à nettoyer côté app_users.
delete from auth.users
 where lower(email) in (
   'admin@electropro.dz',
   'caissier@electropro.dz',
   'vendeur@electropro.dz',
   'magasinier@electropro.dz'
 );

-- Fiches employés livrées avec l'ancien jeu de démonstration.
delete from public.workers
 where id in ('w-caissier', 'w-vendeur', 'w-magasinier');

commit;

-- Doit renvoyer false : l'écran de connexion proposera « Créer un compte Admin ».
select public.admin_exists() as admin_exists,
       (select count(*) from public.app_users) as comptes_restants;
