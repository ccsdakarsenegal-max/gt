-- Cidolfus — profils et qualifications (Neon + Better Auth).
-- Les comptes vivent dans neon_auth."user" (géré par Neon). L'app garde ici
-- ce que l'administrateur valide : statut, rôle, qualifications.
-- Le navigateur passe par la Data API avec le JWT : auth.uid() = id de l'utilisateur.

create type statut_compte as enum ('en_attente', 'actif', 'desactive');

create table public.profils (
  id uuid primary key default auth.uid(),
  matricule text not null unique,
  grade text not null,
  nom_complet text not null,
  unite text not null,
  statut statut_compte not null default 'en_attente',
  role text not null default 'operateur' check (role in ('operateur', 'chef_de_salle', 'admin')),
  cree_le timestamptz not null default now()
);

create table public.qualifications (
  profil_id uuid not null references public.profils (id) on delete cascade,
  poste text not null check (poste in ('MC', 'FC', 'AC', 'TPO', 'ASO', 'SMO')),
  confirmee boolean not null default false,
  primary key (profil_id, poste)
);

alter table public.profils enable row level security;
alter table public.qualifications enable row level security;

grant usage on schema public to authenticated;
grant select, insert on public.profils, public.qualifications to authenticated;

-- Chacun lit sa fiche ; une demande se crée en attente, rôle opérateur, jamais autre chose.
create policy profils_lire_soi on public.profils for select to authenticated using (id = auth.uid());
create policy profils_demande on public.profils for insert to authenticated
  with check (id = auth.uid() and statut = 'en_attente' and role = 'operateur');

-- Qualifications déclarées non confirmées ; l'admin les confirme à l'activation.
create policy quals_lire_soi on public.qualifications for select to authenticated using (profil_id = auth.uid());
create policy quals_demande on public.qualifications for insert to authenticated
  with check (profil_id = auth.uid() and confirmee = false);
