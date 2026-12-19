-- 008 : suivi de vol (cycle de vie, heures réelles, report, escale, historique, correction).
-- À appliquer AVANT de mettre en ligne la version de l'app qui l'accompagne, puis rafraîchir le cache
-- de schéma de la Data API (Neon > Data API > Refresh schema cache) : vue, table et fonction nouvelles.
-- N'efface rien : les vols existants gardent leur phase ; leurs heures réelles restent vides (inconnues).

-- « Décollé » s'affiche « En l'air ». En escale = phase Décollé, escale_le rempli et reparti_le vide.
alter table public.vols
  add column decolle_le timestamptz,
  add column atterri_le timestamptz,
  add column dep_initial timestamptz, -- premier départ prévu, gardé quand le vol est reporté
  add column retard_motif text not null default '' check (length(retard_motif) <= 200),
  add column arrivee_reelle text not null default '' check (arrivee_reelle ~ '^([A-Z]{4})?$'), -- si différente de « arrivee »
  add column escale text check (escale ~ '^[A-Z]{4}$'), -- dernière escale ; les précédentes sont dans l'historique
  add column escale_le timestamptz,
  add column reparti_le timestamptz,
  add column escales_s int not null default 0; -- temps au sol cumulé, à déduire du temps de vol

-- Historique par vol : ajout seul, écrit uniquement par la base.
create table public.vols_historique (
  id bigserial primary key,
  vol_id uuid not null references vols (id) deferrable initially deferred, -- écrit avant la ligne du vol à la création
  horodatage timestamptz not null default now(),
  auteur_id uuid not null default auth.uid() references profils (id),
  texte text not null,
  avant jsonb, -- état du vol avant l'action ; null = action non corrigeable (création, FPL, correction)
  corrige_id bigint unique references vols_historique (id) -- cette ligne annule l'action corrige_id
);
create index vols_historique_vol on vols_historique (vol_id, id desc);
alter table vols_historique enable row level security;
grant select on vols_historique to authenticated;
create policy lire on vols_historique for select to authenticated using (est_actif());

-- Heure réelle saisie par l'opérateur : jamais dans le futur, jamais avant l'étape précédente (à la minute près).
create function public.heure_reelle(h timestamptz, apres timestamptz, quoi text) returns timestamptz
language plpgsql stable set search_path = public as $$
begin
  if h > now() + interval '1 minute' then
    raise exception 'Heure réelle (%) dans le futur : vérifiez la date et l''heure (UTC).', quoi using errcode = '23514';
  end if;
  if h < date_trunc('minute', apres) then
    raise exception 'Heure réelle (%) avant l''étape précédente du vol.', quoi using errcode = '23514';
  end if;
  return h;
end $$;

-- Remplace la fonction de 002 (le trigger trace_vol reste en place).
-- Principe : on repart de l'ancienne ligne et on n'y reporte que les champs de l'action reconnue ;
-- tout le reste (identité du vol, heures hors étape) est refusé ou ignoré.
create or replace function public.trace_vol() returns trigger language plpgsql security definer set search_path = public as $$
declare
  d vols;
  en_escale boolean;
  jour_utc date := (now() at time zone 'utc')::date;
  t text;
  important boolean := false;
begin
  if tg_op = 'INSERT' then
    if new.jour < jour_utc - 1 or new.jour > jour_utc + 30 then
      raise exception 'Date du vol hors limites (aujourd''hui à 30 jours).' using errcode = '23514';
    end if;
    new.phase := 'À venir'; new.decolle_le := null; new.atterri_le := null; new.dep_initial := null;
    new.retard_motif := ''; new.arrivee_reelle := ''; new.escale := null; new.escale_le := null;
    new.reparti_le := null; new.escales_s := 0; new.maj_le := now();
    t := 'créé (H/DEP ' || case when new.jour <> jour_utc then to_char(new.jour, 'DD/MM ') else '' end
      || to_char(new.h_dep, 'HH24MI') || 'Z)';
    perform ecrire_journal('Vol ' || new.indicatif || ' ' || new.depart || ' → ' || new.arrivee || ' ' || t);
    insert into vols_historique (vol_id, texte) values (new.id, 'Vol ' || t);
    return new;
  end if;

  -- corriger_vol() restaure un état antérieur et écrit elle-même la trace.
  if current_setting('cidolfus.correction', true) = 'on' then
    new.maj_le := now();
    return new;
  end if;

  d := new;
  new := old;
  new.maj_le := now();
  en_escale := old.escale_le is not null and old.reparti_le is null and old.phase = 'Décollé';

  if d.phase <> old.phase and (old.phase, d.phase) not in (
    ('À venir', 'Retardé'), ('À venir', 'Décollé'), ('À venir', 'Annulé'),
    ('Retardé', 'Décollé'), ('Retardé', 'Annulé'),
    ('Décollé', 'Atterri'), ('Décollé', 'Dérouté'), ('Dérouté', 'Atterri')
  ) then
    raise exception 'Transition interdite : % → %', old.phase, d.phase using errcode = '23514';
  end if;
  new.phase := d.phase;

  if d.phase = 'Retardé' and (old.phase <> 'Retardé' or (d.jour, d.h_dep) is distinct from (old.jour, old.h_dep)) then
    new.dep_initial := coalesce(old.dep_initial, (old.jour + old.h_dep) at time zone 'utc');
    new.jour := d.jour; new.h_dep := d.h_dep; new.h_att := d.h_att;
    new.retard_motif := trim(d.retard_motif);
    if (d.jour, d.h_dep) is distinct from (old.jour, old.h_dep) then
      if (d.jour + d.h_dep) at time zone 'utc' <= new.dep_initial or d.jour > jour_utc + 30 then
        raise exception 'Le nouveau départ doit être après le départ prévu initialement, dans les 30 jours.' using errcode = '23514';
      end if;
      t := 'Retardé, nouveau départ ' || to_char(new.jour, 'DD/MM ') || to_char(new.h_dep, 'HH24MI') || 'Z';
    else
      t := 'Retardé, heure à confirmer';
    end if;
    if new.retard_motif <> '' then t := t || ' (' || new.retard_motif || ')'; end if;

  elsif d.phase <> old.phase then
    if d.phase = 'Décollé' then
      new.decolle_le := heure_reelle(coalesce(d.decolle_le, now()),
        coalesce(old.dep_initial, (old.jour + old.h_dep) at time zone 'utc') - interval '24 hours', 'décollage');
      t := 'Décollé à ' || to_char(new.decolle_le at time zone 'utc', 'HH24MI') || 'Z';
    elsif d.phase = 'Dérouté' then
      if en_escale then raise exception 'Vol en escale : enregistrez d''abord le redécollage.' using errcode = '23514'; end if;
      new.arrivee_reelle := d.arrivee_reelle; new.h_att := d.h_att;
      t := 'Dérouté' || case when new.arrivee_reelle <> '' then ' vers ' || new.arrivee_reelle else '' end
        || case when new.h_att is distinct from old.h_att then ', H/ATT ' || to_char(new.h_att, 'HH24MI') || 'Z' else '' end;
      important := true;
    elsif d.phase = 'Atterri' then
      if en_escale then -- le vol s'arrête à l'escale
        new.atterri_le := old.escale_le; new.arrivee_reelle := old.escale;
      else
        new.atterri_le := heure_reelle(coalesce(d.atterri_le, now()), coalesce(old.reparti_le, old.decolle_le), 'atterrissage');
      end if;
      t := 'Atterri à ' || to_char(new.atterri_le at time zone 'utc', 'HH24MI') || 'Z, '
        || coalesce(nullif(new.arrivee_reelle, ''), new.arrivee);
    else
      t := 'Annulé';
      important := true;
    end if;

  elsif d.escale_le is distinct from old.escale_le then
    if old.phase <> 'Décollé' or en_escale or d.escale is null or d.escale_le is null then
      raise exception 'Escale impossible : le vol doit être en l''air, avec le terrain (code OACI).' using errcode = '23514';
    end if;
    new.escale := d.escale;
    new.escale_le := heure_reelle(d.escale_le, coalesce(old.reparti_le, old.decolle_le), 'escale');
    new.reparti_le := null;
    t := 'Escale ' || new.escale || ' à ' || to_char(new.escale_le at time zone 'utc', 'HH24MI') || 'Z';

  elsif d.reparti_le is distinct from old.reparti_le then
    if not en_escale or d.reparti_le is null then
      raise exception 'Redécollage impossible : le vol n''est pas en escale.' using errcode = '23514';
    end if;
    new.reparti_le := heure_reelle(d.reparti_le, old.escale_le, 'redécollage');
    new.escales_s := old.escales_s + greatest(0, extract(epoch from new.reparti_le - old.escale_le))::int;
    t := 'Redécollé de ' || old.escale || ' à ' || to_char(new.reparti_le at time zone 'utc', 'HH24MI') || 'Z';

  elsif d.h_att is distinct from old.h_att then
    if old.phase in ('Atterri', 'Annulé') or d.h_att is null then
      raise exception 'H/ATT non modifiable : le vol est terminé.' using errcode = '23514';
    end if;
    new.h_att := d.h_att;
    t := 'H/ATT révisée : ' || coalesce(to_char(old.h_att, 'HH24MI') || 'Z → ', '') || to_char(new.h_att, 'HH24MI') || 'Z';
  end if;

  if t is not null then
    perform ecrire_journal('Vol ' || new.indicatif || ' : '
      || case when new.phase <> old.phase then old.phase || ' → ' else '' end || t, important);
    insert into vols_historique (vol_id, texte, avant) values (new.id, t, to_jsonb(old));
  end if;
  if d.fpl <> old.fpl then
    new.fpl := d.fpl;
    insert into vols_historique (vol_id, texte) values (new.id, 'FPL : ' || old.fpl || ' → ' || new.fpl);
  elsif t is null then
    raise exception 'Modification interdite' using errcode = '42501';
  end if;
  return new;
end $$;

-- Corriger un clic erroné : annule la DERNIÈRE action du vol (celle que l'opérateur a sous les yeux).
-- L'action annulée reste dans l'historique, la correction s'y ajoute avec son auteur et son motif.
create function public.corriger_vol(p_action bigint, p_motif text) returns void
language plpgsql security definer set search_path = public as $$
declare
  a vols_historique;
  v vols;
begin
  if not est_actif() then raise exception 'Compte inactif' using errcode = '42501'; end if;
  if length(trim(coalesce(p_motif, ''))) not between 3 and 200 then
    raise exception 'Motif de la correction obligatoire.' using errcode = '23514';
  end if;
  select * into a from vols_historique where id = p_action;
  perform 1 from vols where id = a.vol_id for update; -- deux corrections simultanées passent l'une après l'autre
  if a.id is null or a.id is distinct from (
    select max(h.id) from vols_historique h
    where h.vol_id = a.vol_id and h.avant is not null
      and not exists (select 1 from vols_historique c where c.corrige_id = h.id)
  ) then
    raise exception 'Seule la dernière action du vol se corrige. Actualisez.' using errcode = '23514';
  end if;
  v := jsonb_populate_record(null::vols, a.avant);
  perform set_config('cidolfus.correction', 'on', true);
  update vols set phase = v.phase, jour = v.jour, h_dep = v.h_dep, h_att = v.h_att, dep_initial = v.dep_initial,
    retard_motif = v.retard_motif, decolle_le = v.decolle_le, atterri_le = v.atterri_le,
    arrivee_reelle = v.arrivee_reelle, escale = v.escale, escale_le = v.escale_le, reparti_le = v.reparti_le,
    escales_s = v.escales_s
  where id = a.vol_id;
  perform set_config('cidolfus.correction', 'off', true);
  insert into vols_historique (vol_id, texte, corrige_id)
    values (a.vol_id, 'Correction : « ' || a.texte || ' » annulé (' || trim(p_motif) || ')', a.id);
  perform ecrire_journal('Vol ' || v.indicatif || ' : correction, « ' || a.texte || ' » annulé, retour à '
    || v.phase || ' (' || trim(p_motif) || ')');
end $$;
revoke execute on function public.corriger_vol(bigint, text) from public;
grant execute on function public.corriger_vol(bigint, text) to authenticated;

-- Vols à suivre maintenant : ceux du jour UTC, plus tout vol non terminé quel que soit son jour (reporté,
-- encore en l'air à minuit, oublié), plus ceux terminés aujourd'hui. L'heure est celle du serveur.
create view public.vols_suivis with (security_invoker = true) as
select * from public.vols
where jour = (now() at time zone 'utc')::date
   or phase in ('À venir', 'Retardé', 'Décollé', 'Dérouté')
   or atterri_le >= date_trunc('day', now(), 'UTC')
   or (phase = 'Annulé' and maj_le >= date_trunc('day', now(), 'UTC'));
grant select on public.vols_suivis to authenticated;
