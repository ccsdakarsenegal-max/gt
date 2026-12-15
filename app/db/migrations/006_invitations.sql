-- Invitations : un matricule invité est activé dès sa demande d'accès (rôle donné, qualifications cochées confirmées).
-- Le mot de passe reste choisi par la personne elle-même. Invitation à usage unique.
-- Table invisible depuis le navigateur (aucun droit à authenticated) : créée par l'admin depuis la console.
create table public.invitations (
  matricule text primary key,
  role text not null default 'operateur' check (role in ('operateur', 'chef_de_salle', 'admin')),
  cree_le timestamptz not null default now(),
  utilisee_le timestamptz
);
alter table invitations enable row level security;

create function public.appliquer_invitation() returns trigger language plpgsql security definer set search_path = public as $$
declare r text;
begin
  update invitations set utilisee_le = now() where matricule = new.matricule and utilisee_le is null returning role into r;
  if r is null then return null; end if;
  perform set_config('cidolfus.invitation', 'on', true);
  update profils set statut = 'actif', role = r where id = new.id;
  perform set_config('cidolfus.invitation', 'off', true);
  return null;
end $$;
create trigger appliquer_invitation after insert on profils for each row execute function appliquer_invitation();

create function public.confirmer_si_invite() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from invitations i join profils p on p.matricule = i.matricule where p.id = new.profil_id) then
    update qualifications set confirmee = true where profil_id = new.profil_id and poste = new.poste;
  end if;
  return null;
end $$;
create trigger confirmer_si_invite after insert on qualifications for each row execute function confirmer_si_invite();

-- Un compte ne peut pas changer son propre statut / rôle, sauf pendant l'application d'une invitation.
create or replace function public.trace_profil() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if current_setting('cidolfus.invitation', true) = 'on' then
    perform ecrire_journal('Compte ' || new.matricule || ' (' || new.grade || ' ' || new.nom_complet || ') activé sur invitation, rôle ' || new.role);
    return new;
  end if;
  if new.id = auth.uid() and (new.role <> old.role or new.statut <> old.statut) then
    raise exception 'Vous ne pouvez pas modifier votre propre compte.' using errcode = '23514';
  end if;
  if auth.uid() is null then return new; end if;
  if new.statut <> old.statut then
    perform ecrire_journal('Compte ' || new.matricule || ' (' || new.grade || ' ' || new.nom_complet || ') : '
      || old.statut || ' → ' || new.statut || ' par ' || signature(auth.uid()));
  end if;
  if new.role <> old.role then
    perform ecrire_journal('Compte ' || new.matricule || ' : rôle ' || new.role || ' attribué par ' || signature(auth.uid()));
  end if;
  return new;
end $$;
