-- 009 : administration complète (invitations, libération d'un poste, correction d'une fiche, qualifications).
-- À exécuter en une seule transaction. Rien n'est supprimé. Après application : rafraîchir le cache de schéma
-- de la Data API (Neon > Data API > Refresh schema cache), sinon les nouvelles colonnes restent invisibles.

-- ── Invitations ────────────────────────────────────────────────────────────────────────────────────────────
-- Une invitation ouvre un compte déjà actif à qui connaît le matricule : elle expire au bout de 7 jours
-- (les invitations existantes non utilisées expirent donc 7 jours après cette migration), s'annule sans
-- s'effacer, et ne donne jamais le rôle admin depuis l'application.
alter table public.invitations
  add column cree_par uuid default auth.uid() references public.profils (id),
  add column expire_le timestamptz not null default now() + interval '7 days',
  add column annulee_le timestamptz,
  add column utilisee_par uuid; -- sans clé étrangère : une 2e clé vers profils casserait la jointure « auteur »

-- « ab12 » et « AB12 » sont la même personne (l'adresse de connexion ignore déjà la casse).
-- Si cette ligne échoue, deux fiches ne diffèrent que par la casse : à régler à la main avant de continuer.
create unique index profils_matricule_sans_casse on public.profils (upper(matricule));

grant select, insert (matricule, role), update (annulee_le) on public.invitations to authenticated;
create policy invitations_admin_lire on public.invitations for select to authenticated using (est_admin());
create policy invitations_admin_creer on public.invitations for insert to authenticated with check (est_admin());
create policy invitations_admin_maj on public.invitations for update to authenticated
  using (est_admin()) with check (est_admin());

create function public.regles_invitation() returns trigger language plpgsql security definer set search_path = public as $$
declare action text;
begin
  -- Utilisation par appliquer_invitation() (trigger imbriqué) : rien à contrôler.
  if tg_op = 'UPDATE' and (pg_trigger_depth() > 1 or auth.uid() is null) then return new; end if;

  if tg_op = 'INSERT' then
    new.matricule := upper(regexp_replace(new.matricule, '\s', '', 'g'));
    if new.matricule !~ '^[A-Z0-9._-]{2,30}$' then
      raise exception 'Matricule invalide : 2 à 30 lettres ou chiffres.' using errcode = '23514';
    end if;
    new.cree_le := now(); new.utilisee_le := null; new.utilisee_par := null; new.annulee_le := null; new.cree_par := auth.uid();
    new.expire_le := now() + interval '7 days';
    action := 'créée';
  else
    if old.utilisee_le is not null then
      raise exception 'Cette invitation a déjà été utilisée.' using errcode = '23514';
    end if;
    if new.matricule <> old.matricule or new.role <> old.role then
      raise exception 'Modification interdite' using errcode = '42501';
    end if;
    if new.annulee_le is not null and old.annulee_le is null then
      new := old; new.annulee_le := now();
      action := 'annulée';
    elsif new.annulee_le is null and (old.annulee_le is not null or old.expire_le <= now()) then
      new := old; new.annulee_le := null; new.cree_le := now(); new.cree_par := auth.uid();
      new.expire_le := now() + interval '7 days';
      action := 'renouvelée';
    else
      return old; -- rien à changer
    end if;
  end if;

  if action <> 'annulée' then
    if exists (select 1 from profils where upper(matricule) = upper(new.matricule)) then
      raise exception 'Ce matricule a déjà un compte : gérez-le dans l''onglet Comptes.' using errcode = '23514';
    end if;
    if auth.uid() is not null and new.role = 'admin' then
      raise exception 'Le rôle administrateur ne se donne pas par invitation : attribuez-le après activation.' using errcode = '23514';
    end if;
  end if;
  if auth.uid() is not null then
    -- Matricule masqué : la main courante est lue par toute la salle et le matricule suffit à utiliser l'invitation.
    perform ecrire_journal('Invitation …' || right(new.matricule, 2) || ' (' || new.role || ') ' || action || ' par ' || signature(auth.uid()));
  end if;
  return new;
end $$;
create trigger regles_invitation before insert or update on public.invitations
  for each row execute function regles_invitation();

create or replace function public.appliquer_invitation() returns trigger language plpgsql security definer set search_path = public as $$
declare r text;
begin
  update invitations set utilisee_le = now(), utilisee_par = new.id
    where upper(matricule) = upper(new.matricule) and utilisee_le is null and annulee_le is null and expire_le > now()
    returning role into r;
  if r is null then return null; end if;
  perform set_config('cidolfus.invitation', 'on', true);
  update profils set statut = 'actif', role = r where id = new.id;
  perform set_config('cidolfus.invitation', 'off', true);
  return null;
end $$;

-- Corrige une faille de la 006 : une personne invitée pouvait, des mois plus tard, s'ajouter une qualification
-- aussitôt confirmée. Seules celles déclarées dans la foulée de l'inscription sont confirmées.
create or replace function public.confirmer_si_invite() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not new.confirmee and exists (
    select 1 from invitations where utilisee_par = new.profil_id and utilisee_le > now() - interval '10 minutes'
  ) then
    update qualifications set confirmee = true where profil_id = new.profil_id and poste = new.poste;
  end if;
  return null;
end $$;

-- ── Comptes : correction de la fiche ───────────────────────────────────────────────────────────────────────
-- Le matricule ne se corrige pas : c'est l'identifiant de connexion.
grant update (grade, nom_complet, unite) on public.profils to authenticated;

-- Une fiche trop longue ferait échouer l'écriture en main courante (1000 caractères), donc toute action sur elle.
alter table public.profils add constraint profils_longueurs check (
  length(trim(matricule)) between 1 and 60 and length(trim(grade)) between 1 and 30
  and length(trim(nom_complet)) between 1 and 120 and length(trim(unite)) between 1 and 120) not valid;

create or replace function public.trace_profil() returns trigger language plpgsql security definer set search_path = public as $$
declare corrections text;
begin
  if current_setting('cidolfus.invitation', true) = 'on' then
    perform ecrire_journal('Compte ' || new.matricule || ' (' || new.grade || ' ' || new.nom_complet || ') activé sur invitation, rôle ' || new.role);
    return new;
  end if;
  if new.id = auth.uid() and (new.role <> old.role or new.statut <> old.statut) then
    raise exception 'Vous ne pouvez pas modifier votre propre compte.' using errcode = '23514';
  end if;
  if auth.uid() is null then return new; end if; -- changement fait depuis la console Neon : pas d'auteur
  if new.id <> old.id or new.matricule <> old.matricule or new.cree_le <> old.cree_le then
    raise exception 'Modification interdite' using errcode = '42501';
  end if;
  new.grade := trim(new.grade); new.nom_complet := trim(new.nom_complet); new.unite := trim(new.unite);
  corrections := concat_ws(', ',
    case when new.grade <> old.grade then 'grade ' || old.grade || ' → ' || new.grade end,
    case when new.nom_complet <> old.nom_complet then 'nom ' || old.nom_complet || ' → ' || new.nom_complet end,
    case when new.unite <> old.unite then 'unité ' || old.unite || ' → ' || new.unite end);
  if corrections <> '' then
    perform ecrire_journal('Compte ' || new.matricule || ' : fiche corrigée (' || corrections || ') par ' || signature(auth.uid()));
  end if;
  if new.statut <> old.statut then
    perform ecrire_journal('Compte ' || new.matricule || ' (' || new.grade || ' ' || new.nom_complet || ') : '
      || old.statut || ' → ' || new.statut || ' par ' || signature(auth.uid()));
    -- Un compte désactivé ne peut plus quitter son poste lui-même : on le libère.
    if new.statut = 'desactive' then
      update prises_de_service set fin = now(), liberation_motif = 'compte désactivé' where profil_id = new.id and fin is null;
    end if;
  end if;
  if new.role <> old.role then
    perform ecrire_journal('Compte ' || new.matricule || ' : rôle ' || new.role || ' attribué par ' || signature(auth.uid()));
  end if;
  return new;
end $$;

-- ── Qualifications : ajout par l'admin, et chaque confirmation ou retrait tracé ────────────────────────────
create policy quals_admin_ajouter on public.qualifications for insert to authenticated with check (est_admin());

create function public.trace_qualifications() returns trigger language plpgsql security definer set search_path = public as $$
declare l record;
begin
  if auth.uid() is null then return null; end if;
  if tg_op = 'INSERT' then
    for l in select p.matricule, string_agg(n.poste, ', ' order by n.poste) as postes
      from nouvelles n join profils p on p.id = n.profil_id where n.confirmee group by p.matricule
    loop
      perform ecrire_journal('Compte ' || l.matricule || ' : qualification ajoutée ' || l.postes || ' par ' || signature(auth.uid()));
    end loop;
    return null;
  end if;
  for l in select p.matricule, n.confirmee, string_agg(n.poste, ', ' order by n.poste) as postes
    from nouvelles n join anciennes a using (profil_id, poste) join profils p on p.id = n.profil_id
    where n.confirmee <> a.confirmee group by p.matricule, n.confirmee
  loop
    perform ecrire_journal('Compte ' || l.matricule || ' : qualification ' || case when l.confirmee then 'confirmée ' else 'retirée ' end
      || l.postes || case when pg_trigger_depth() > 1 then ' sur invitation' else ' par ' || signature(auth.uid()) end);
  end loop;
  return null;
end $$;
create trigger trace_qualifications_ajout after insert on public.qualifications
  referencing new table as nouvelles for each statement execute function trace_qualifications();
create trigger trace_qualifications_maj after update on public.qualifications
  referencing old table as anciennes new table as nouvelles for each statement execute function trace_qualifications();

-- ── Postes : libération par l'admin, avec motif ────────────────────────────────────────────────────────────
-- Pas de colonne « libéré par » : l'auteur est dans la main courante (une 2e clé vers profils casserait la
-- jointure « titulaire » de la Data API).
alter table public.prises_de_service
  add column liberation_motif text check (length(trim(liberation_motif)) between 3 and 300);

create policy liberer on public.prises_de_service for update to authenticated
  using (est_admin() and fin is null) with check (est_admin());

create or replace function public.regles_prise() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from qualifications where profil_id = new.profil_id and poste = new.poste_code and confirmee) then
      raise exception 'Qualification % non confirmée', new.poste_code using errcode = '42501';
    end if;
    new.debut := now(); new.arme_le := null; new.defaut_le := null; new.defaut_motif := null; new.fin := null;
    new.liberation_motif := null;
    return new;
  end if;
  -- UPDATE : on ne change ni le poste, ni le titulaire, ni le début ; une prise close reste close
  if new.poste_code <> old.poste_code or new.profil_id <> old.profil_id or new.debut <> old.debut or old.fin is not null then
    raise exception 'Modification interdite' using errcode = '42501';
  end if;
  if pg_trigger_depth() = 1 then
    if auth.uid() = old.profil_id then
      new.liberation_motif := null; -- le titulaire quitte son poste, il ne le « libère » pas
    elsif auth.uid() is not null then
      -- Un admin ne peut que libérer le poste d'un autre : ni armer, ni signaler un défaut à sa place.
      if new.arme_le is distinct from old.arme_le or new.defaut_le is distinct from old.defaut_le
        or new.defaut_motif is distinct from old.defaut_motif or new.fin is null then
        raise exception 'Modification interdite' using errcode = '42501';
      end if;
      if length(trim(coalesce(new.liberation_motif, ''))) < 3 then
        raise exception 'Indiquez le motif de la libération.' using errcode = '23514';
      end if;
    end if;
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
    if new.liberation_motif is not null then
      new.liberation_motif := trim(new.liberation_motif);
      perform ecrire_journal('Poste ' || new.poste_code || ' libéré par ' || signature(auth.uid()) || ' (tenu par '
        || signature(new.profil_id) || ') : ' || new.liberation_motif, true);
    else
      perform ecrire_journal('Poste ' || new.poste_code || ' quitté par ' || signature(new.profil_id));
    end if;
  end if;
  return new;
end $$;
