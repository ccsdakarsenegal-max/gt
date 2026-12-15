-- Détresse (événement horodaté, une seule ouverte à la fois) et relève (sortant signe, entrant prend connaissance).

create table public.detresses (
  id uuid primary key default gen_random_uuid(),
  ouverte_le timestamptz not null default now(),
  ouverte_par uuid not null default auth.uid() references profils (id),
  close_le timestamptz,
  close_par uuid references profils (id),
  resume text
);
create unique index une_detresse_ouverte on detresses ((true)) where close_le is null;

create table public.detresse_points (
  detresse_id uuid not null references detresses (id),
  point_code text not null check (point_code ~ '^[AB][0-9]{1,2}$'),
  coche_le timestamptz not null default now(),
  coche_par uuid not null default auth.uid() references profils (id),
  primary key (detresse_id, point_code)
);

create function public.regles_detresse() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.ouverte_le := now(); new.ouverte_par := auth.uid(); new.close_le := null; new.close_par := null; new.resume := null;
    perform ecrire_journal('DÉTRESSE ouverte par ' || signature(auth.uid()), true);
    return new;
  end if;
  if old.close_le is not null or new.ouverte_le <> old.ouverte_le or new.ouverte_par <> old.ouverte_par then
    raise exception 'Modification interdite' using errcode = '42501';
  end if;
  if new.close_le is not null then
    if length(trim(coalesce(new.resume, ''))) < 3 then raise exception 'Résumé obligatoire pour clore' using errcode = '23514'; end if;
    new.close_le := now(); new.close_par := auth.uid(); new.resume := trim(new.resume);
    perform ecrire_journal('DÉTRESSE close (ouverte à ' || to_char(old.ouverte_le at time zone 'utc', 'HH24MI') || 'Z, '
      || (select count(*) from detresse_points where detresse_id = new.id) || ' points cochés) : ' || new.resume
      || ' — ' || signature(auth.uid()), true);
  end if;
  return new;
end $$;
create trigger regles_detresse before insert or update on detresses for each row execute function regles_detresse();

create table public.releves (
  id uuid primary key default gen_random_uuid(),
  genere_le timestamptz not null default now(),
  contenu text not null check (length(contenu) between 10 and 20000),
  sortant_id uuid not null default auth.uid() references profils (id),
  signe_le timestamptz not null default now(),
  entrant_id uuid references profils (id),
  pris_connaissance_le timestamptz
);

create function public.regles_releve() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if mon_role() not in ('chef_de_salle', 'admin') then
      raise exception 'Réservé au chef de salle' using errcode = '42501';
    end if;
    new.genere_le := now(); new.signe_le := now(); new.sortant_id := auth.uid(); new.entrant_id := null; new.pris_connaissance_le := null;
    -- Les postes sont libérés pour la vacation suivante
    update prises_de_service set fin = now() where fin is null;
    perform ecrire_journal('Relève signée par ' || signature(auth.uid()) || ' (sortant) — postes libérés', true);
    return new;
  end if;
  if old.pris_connaissance_le is not null or new.contenu <> old.contenu or new.sortant_id <> old.sortant_id then
    raise exception 'Relève déjà close' using errcode = '42501';
  end if;
  if auth.uid() = old.sortant_id then
    raise exception 'L''entrant doit être une autre personne que le sortant' using errcode = '23514';
  end if;
  new.entrant_id := auth.uid(); new.pris_connaissance_le := now();
  perform ecrire_journal('Relève : prise de connaissance par ' || signature(auth.uid()) || ' (entrant)', true);
  return new;
end $$;
create trigger regles_releve before insert or update on releves for each row execute function regles_releve();

alter table detresses enable row level security;
alter table detresse_points enable row level security;
alter table releves enable row level security;

grant select, insert, update on detresses, releves to authenticated;
grant select, insert on detresse_points to authenticated;

create policy lire on detresses for select to authenticated using (est_actif());
create policy ouvrir on detresses for insert to authenticated with check (est_actif());
create policy clore on detresses for update to authenticated using (est_actif() and close_le is null) with check (est_actif());
create policy lire on detresse_points for select to authenticated using (est_actif());
create policy cocher on detresse_points for insert to authenticated with check (
  est_actif() and coche_par = auth.uid()
  and exists (select 1 from detresses d where d.id = detresse_id and d.close_le is null));
create policy lire on releves for select to authenticated using (est_actif());
create policy signer on releves for insert to authenticated with check (est_actif());
create policy prendre_connaissance on releves for update to authenticated
  using (est_actif() and pris_connaissance_le is null) with check (est_actif());
