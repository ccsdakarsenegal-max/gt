-- Cidolfus — vacation : postes, prise de service, armement, main courante, vols, radios.
-- Sécurité : tout passe par la RLS ; seuls les comptes « actif » lisent ou écrivent.
-- La main courante est en ajout seul (aucun UPDATE/DELETE accordé). Les entrées automatiques
-- sont écrites par des triggers (security definer), jamais par le navigateur.

-- Qui suis-je ? (security definer : lit profils sans dépendre de sa RLS)
create function public.est_actif() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profils where id = auth.uid() and statut = 'actif')
$$;
create function public.mon_role() returns text language sql stable security definer set search_path = public as $$
  select role from profils where id = auth.uid() and statut = 'actif'
$$;
create function public.signature(p uuid) returns text language sql stable security definer set search_path = public as $$
  select grade || ' ' || nom_complet from profils where id = p
$$;

-- Postes et check-lists (MANEX ch. 3 § 1.1–1.2, repris de la v1)
create table public.postes (
  code text primary key,
  libelle text not null,
  qualification text not null,
  phases text not null,
  ordre int not null
);
create table public.controles (
  id serial primary key,
  poste_code text not null references postes (code),
  ordre int not null,
  libelle text not null,
  unique (poste_code, ordre)
);

insert into postes values
  ('MC', 'Master Controller', 'Officier contrôleur de défense aérienne', 'A, B', 1),
  ('FC', 'Contrôleur En-Route-Interception', 'Contrôleur En-Route-Interception', 'A, B', 2),
  ('AC', 'Assistant contrôleur', 'Contrôleur aérien', 'A, B', 3),
  ('TPO', 'Track Production Officer', 'Opérateur de surveillance aérienne', 'A (optimal), B selon charge', 4),
  ('ASO', 'Opérateur de surveillance', 'Opérateur de surveillance aérienne', 'A, B, C', 5),
  ('SMO', 'Technicien C2', 'Technicien C2', 'A, B', 6);

insert into controles (poste_code, ordre, libelle) values
  ('MC', 1, 'Briefing matinal de la situation opérationnelle effectué'),
  ('MC', 2, 'Consignes du cahier de marche prises'),
  ('MC', 3, 'Situation aérienne générale vérifiée sur la zone'),
  ('MC', 4, 'Zones GOR et survols du jour passés en revue'),
  ('FC', 1, 'Journal de bord FC ouvert (jour à 07h30Z)'),
  ('FC', 2, 'Cabine(s) armée(s) selon l''activité'),
  ('FC', 3, 'Assistant contrôleur en place'),
  ('FC', 4, 'Rappel : 3 vols simultanés à éviter (2 maximum, sauf tests ou entraînement)'),
  ('AC', 1, 'Coordination des cabines établie'),
  ('AC', 2, 'Coordination ASECNA (tours, CRNA) établie'),
  ('TPO', 1, 'Mise en place faite, consignes du cahier de marche prises'),
  ('TPO', 2, 'Images état Radar et System affichées'),
  ('TPO', 3, 'Autorisations de survol de la zone exploitées'),
  ('TPO', 4, 'Menu d''alertes opérateurs visualisé'),
  ('TPO', 5, 'Plans de vol en attente visualisés'),
  ('TPO', 6, 'Zones à statuts particuliers (ACM) visualisées'),
  ('ASO', 1, 'Veille des fréquences communes et de détresse'),
  ('ASO', 2, 'Classification confirmée avec le MC'),
  ('SMO', 1, 'État de la station vérifié'),
  ('SMO', 2, 'Liaisons de données vérifiées'),
  ('SMO', 3, 'État des radars vérifié'),
  ('SMO', 4, 'État des radios vérifié');

-- Main courante : ajout seul
create table public.journal (
  id bigserial primary key,
  horodatage timestamptz not null default now(),
  auteur_id uuid not null default auth.uid(),
  type text not null default 'libre' check (type in ('auto', 'libre', 'rectificatif')),
  texte text not null check (length(trim(texte)) between 1 and 1000),
  important boolean not null default false,
  rectifie_id bigint references journal (id)
);
create index journal_horodatage on journal (horodatage desc);

create function public.ecrire_journal(texte text, important boolean default false) returns void
language sql security definer set search_path = public as $$
  insert into journal (auteur_id, type, texte, important) values (auth.uid(), 'auto', texte, important)
$$;
revoke execute on function public.ecrire_journal(text, boolean) from public;

-- Prise de service : un poste = une personne ; une personne = un poste ouvert
create table public.prises_de_service (
  id uuid primary key default gen_random_uuid(),
  poste_code text not null references postes (code),
  profil_id uuid not null default auth.uid() references profils (id),
  debut timestamptz not null default now(),
  arme_le timestamptz,
  defaut_motif text,
  defaut_le timestamptz,
  fin timestamptz
);
create unique index un_titulaire_par_poste on prises_de_service (poste_code) where fin is null;
create unique index un_poste_par_personne on prises_de_service (profil_id) where fin is null;

create table public.controles_coches (
  prise_id uuid not null references prises_de_service (id),
  controle_id int not null references controles (id),
  coche_le timestamptz not null default now(),
  primary key (prise_id, controle_id)
);

-- Règles métier de la prise de service, appliquées par la base
create function public.regles_prise() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from qualifications where profil_id = new.profil_id and poste = new.poste_code and confirmee) then
      raise exception 'Qualification % non confirmée', new.poste_code using errcode = '42501';
    end if;
    new.debut := now(); new.arme_le := null; new.defaut_le := null; new.defaut_motif := null; new.fin := null;
    return new;
  end if;
  -- UPDATE : on ne change ni le poste, ni le titulaire, ni le début ; une prise close reste close
  if new.poste_code <> old.poste_code or new.profil_id <> old.profil_id or new.debut <> old.debut or old.fin is not null then
    raise exception 'Modification interdite' using errcode = '42501';
  end if;
  if new.arme_le is not null and old.arme_le is null then
    if (select count(*) from controles_coches where prise_id = new.id) < (select count(*) from controles where poste_code = new.poste_code) then
      raise exception 'Check-list incomplète' using errcode = '23514';
    end if;
    new.arme_le := now(); new.defaut_le := null; new.defaut_motif := null;
    perform ecrire_journal('Poste ' || new.poste_code || ' armé par ' || signature(new.profil_id));
  end if;
  if new.defaut_motif is not null and old.defaut_motif is distinct from new.defaut_motif then
    if length(trim(new.defaut_motif)) < 3 then raise exception 'Motif obligatoire' using errcode = '23514'; end if;
    new.defaut_le := now(); new.arme_le := null;
    perform ecrire_journal('Défaut poste ' || new.poste_code || ' : ' || new.defaut_motif || ' (' || signature(new.profil_id) || ')', true);
  end if;
  if new.fin is not null and old.fin is null then
    new.fin := now();
    perform ecrire_journal('Poste ' || new.poste_code || ' quitté par ' || signature(new.profil_id));
  end if;
  return new;
end $$;
create trigger regles_prise before insert or update on prises_de_service for each row execute function regles_prise();

-- Vols du jour : jamais supprimés (phase « Annulé »)
create table public.vols (
  id uuid primary key default gen_random_uuid(),
  jour date not null default (now() at time zone 'utc')::date,
  escadron text not null,
  tag text not null default '' check (tag in ('', 'EVASAN', 'SAR', 'QRA', 'Entraînement')),
  indicatif text not null check (length(trim(indicatif)) between 2 and 20),
  aeronef text not null default '',
  mission text not null default '',
  depart text not null check (length(depart) = 4),
  arrivee text not null check (length(arrivee) = 4),
  h_dep time not null,
  h_att time,
  fpl text not null default 'Reçu' check (fpl in ('Reçu', 'Vérifié', 'Clos')),
  phase text not null default 'À venir' check (phase in ('À venir', 'Retardé', 'Décollé', 'Dérouté', 'Atterri', 'Annulé')),
  cree_par uuid not null default auth.uid(),
  maj_le timestamptz not null default now()
);
create index vols_jour on vols (jour, h_dep);

create function public.trace_vol() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform ecrire_journal('Vol ' || new.indicatif || ' ' || new.depart || ' → ' || new.arrivee || ' créé (H/DEP ' || to_char(new.h_dep, 'HH24MI') || 'Z)');
  elsif new.phase <> old.phase then
    perform ecrire_journal('Vol ' || new.indicatif || ' : ' || old.phase || ' → ' || new.phase, new.phase in ('Dérouté', 'Annulé'));
  end if;
  new.maj_le := now();
  return new;
end $$;
create trigger trace_vol before insert or update on vols for each row execute function trace_vol();

-- Radios : 7 lignes fixes, mises à jour par le SMO armé (ou chef de salle / admin)
create table public.radios (
  code text primary key,
  ordre int not null,
  etat text not null default 'non_verifiee' check (etat in ('non_verifiee', 'ok', 'panne')),
  observation text not null default '',
  controle_le timestamptz,
  controle_par uuid
);
insert into radios (code, ordre) values ('VHF1', 1), ('VHF1D', 2), ('VHF2', 3), ('VHF3', 4), ('UHF1', 5), ('UHF2', 6), ('UHF3', 7);

create function public.peut_gerer_radios() returns boolean language sql stable security definer set search_path = public as $$
  select mon_role() in ('chef_de_salle', 'admin')
      or exists (select 1 from prises_de_service where profil_id = auth.uid() and poste_code = 'SMO' and fin is null and arme_le is not null)
$$;

create function public.trace_radio() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.code <> old.code then raise exception 'Modification interdite' using errcode = '42501'; end if;
  if new.etat = 'panne' and length(trim(new.observation)) < 3 then raise exception 'Observation obligatoire' using errcode = '23514'; end if;
  new.controle_le := now(); new.controle_par := auth.uid();
  if new.etat <> old.etat then
    perform ecrire_journal('Radio ' || new.code || ' : ' || case new.etat when 'ok' then 'OK' when 'panne' then 'PANNE — ' || new.observation else 'non vérifiée' end, new.etat = 'panne');
  end if;
  return new;
end $$;
create trigger trace_radio before update on radios for each row execute function trace_radio();

-- Droits
alter table postes enable row level security;
alter table controles enable row level security;
alter table journal enable row level security;
alter table prises_de_service enable row level security;
alter table controles_coches enable row level security;
alter table vols enable row level security;
alter table radios enable row level security;

grant select on postes, controles, journal, prises_de_service, controles_coches, vols, radios to authenticated;
grant insert on journal, prises_de_service, controles_coches, vols to authenticated;
grant update on prises_de_service, vols, radios to authenticated;
grant usage on sequence journal_id_seq to authenticated;
-- Le profil d'un collègue (grade, nom) s'affiche partout : lecture des profils actifs pour les actifs
create policy profils_lire_actifs on profils for select to authenticated using (est_actif() and statut = 'actif');
create policy quals_lire_actifs on qualifications for select to authenticated using (est_actif());

create policy lire on postes for select to authenticated using (est_actif());
create policy lire on controles for select to authenticated using (est_actif());
create policy lire on journal for select to authenticated using (est_actif());
create policy ecrire on journal for insert to authenticated
  with check (est_actif() and auteur_id = auth.uid() and type in ('libre', 'rectificatif'));

create policy lire on prises_de_service for select to authenticated using (est_actif());
create policy prendre on prises_de_service for insert to authenticated with check (est_actif() and profil_id = auth.uid());
create policy mettre_a_jour on prises_de_service for update to authenticated
  using (est_actif() and profil_id = auth.uid()) with check (profil_id = auth.uid());

create policy lire on controles_coches for select to authenticated using (est_actif());
create policy cocher on controles_coches for insert to authenticated with check (
  est_actif() and exists (
    select 1 from prises_de_service p join controles c on c.poste_code = p.poste_code
    where p.id = prise_id and c.id = controle_id and p.profil_id = auth.uid() and p.fin is null and p.arme_le is null));

create policy lire on vols for select to authenticated using (est_actif());
create policy creer on vols for insert to authenticated with check (est_actif() and cree_par = auth.uid());
create policy mettre_a_jour on vols for update to authenticated using (est_actif()) with check (est_actif());

create policy lire on radios for select to authenticated using (est_actif());
create policy mettre_a_jour on radios for update to authenticated using (peut_gerer_radios()) with check (peut_gerer_radios());
