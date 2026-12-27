-- 011 : liste des escadrons proposés à la création d'un vol, gérée par l'administrateur.
-- À exécuter en une seule transaction. Rien n'est supprimé, la table vols n'est pas touchée : un vol garde le nom
-- d'escadron écrit à sa création, même si cet escadron est ensuite renommé ou masqué.
-- Après application : rafraîchir le cache de schéma de la Data API (Neon > Data API > Refresh schema cache).

create table public.escadrons (
  id int generated always as identity primary key,
  nom text not null check (length(nom) between 2 and 30),
  actif boolean not null default true,
  ordre int not null default 100 -- les ajouts se rangent après la liste d'origine, avant « Autre »
);
create unique index escadrons_nom_sans_casse on public.escadrons (upper(nom));

insert into public.escadrons (nom, ordre) values
  ('TRANSPORT', 1), ('CHASSE', 2), ('BAT', 3), ('BET', 4), ('BAL', 5), ('BAK', 6), ('GND', 7), ('Autre', 1000);

create function public.regles_escadron() returns trigger language plpgsql security definer set search_path = public as $$
declare action text;
begin
  new.nom := trim(regexp_replace(new.nom, '\s+', ' ', 'g'));
  if length(new.nom) not between 2 and 30 then
    raise exception 'Nom d''escadron : 2 à 30 caractères.' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and old.actif and not new.actif then
    -- Verrou : deux masquages simultanés ne peuvent pas vider la liste.
    perform 1 from escadrons where actif order by id for update;
    if not exists (select 1 from escadrons where actif and id <> new.id) then
      raise exception 'Gardez au moins un escadron dans la liste.' using errcode = '23514';
    end if;
  end if;
  if auth.uid() is null then return new; end if; -- changement fait depuis la console Neon : pas d'auteur
  action := case when tg_op = 'INSERT' then 'ajouté' else concat_ws(', ',
    case when new.nom <> old.nom then 'renommé (avant : ' || old.nom || ')' end,
    case when new.actif and not old.actif then 'remis dans la liste' end,
    case when old.actif and not new.actif then 'masqué' end) end;
  if action <> '' then
    perform ecrire_journal('Escadron ' || new.nom || ' ' || action || ' par ' || signature(auth.uid()));
  end if;
  return new;
end $$;
create trigger regles_escadron before insert or update on public.escadrons
  for each row execute function regles_escadron();

alter table public.escadrons enable row level security;
grant select, insert (nom), update (nom, actif) on public.escadrons to authenticated;
create policy lire on public.escadrons for select to authenticated using (est_actif());
create policy ajouter on public.escadrons for insert to authenticated with check (est_admin());
create policy modifier on public.escadrons for update to authenticated using (est_admin()) with check (est_admin());
