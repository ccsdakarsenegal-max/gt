-- Feuille de route : axes et notes d'action. Lecture : comptes actifs. Écriture : chef de salle ou admin.
-- Aucune suppression : un axe s'archive, une note se clôt (« Faite » ou « Abandonnée »).

create table public.axes (
  id uuid primary key default gen_random_uuid(),
  titre text not null check (length(trim(titre)) between 3 and 200),
  responsable text not null default '' check (length(responsable) <= 80),
  echeance date,
  avancement int not null default 0 check (avancement between 0 and 100),
  archive boolean not null default false,
  cree_par uuid not null default auth.uid() references profils (id),
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  axe_id uuid references axes (id),
  texte text not null check (length(trim(texte)) between 3 and 1000),
  responsable text not null default '' check (length(responsable) <= 80),
  echeance date,
  haute boolean not null default false,
  statut text not null default 'Ouverte' check (statut in ('Ouverte', 'En cours', 'Faite', 'Abandonnée')),
  cree_par uuid not null default auth.uid() references profils (id),
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);

-- L'auteur et les dates sont posés par la base, jamais par le navigateur.
create function public.trace_feuille() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.cree_par := auth.uid(); new.cree_le := now();
  else
    new.cree_par := old.cree_par; new.cree_le := old.cree_le;
  end if;
  new.maj_le := now();
  return new;
end $$;
create trigger trace_axe before insert or update on axes for each row execute function trace_feuille();
create trigger trace_note before insert or update on notes for each row execute function trace_feuille();

alter table axes enable row level security;
alter table notes enable row level security;
grant select, insert, update on axes, notes to authenticated;

create policy lire on axes for select to authenticated using (est_actif());
create policy creer on axes for insert to authenticated with check (mon_role() in ('chef_de_salle', 'admin'));
create policy modifier on axes for update to authenticated
  using (mon_role() in ('chef_de_salle', 'admin')) with check (mon_role() in ('chef_de_salle', 'admin'));
create policy lire on notes for select to authenticated using (est_actif());
create policy creer on notes for insert to authenticated with check (mon_role() in ('chef_de_salle', 'admin'));
create policy modifier on notes for update to authenticated
  using (mon_role() in ('chef_de_salle', 'admin')) with check (mon_role() in ('chef_de_salle', 'admin'));
