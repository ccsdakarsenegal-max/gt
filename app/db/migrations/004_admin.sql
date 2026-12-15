-- Administration : valider les demandes, confirmer les qualifications, rôles, désactivation.
-- Un admin ne peut pas modifier son propre rôle ni son propre statut. Chaque action va en main courante.
create function public.est_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(mon_role() = 'admin', false)
$$;

grant update (statut, role) on profils to authenticated;
grant update (confirmee) on qualifications to authenticated;

create policy profils_admin_lire on profils for select to authenticated using (est_admin());
create policy profils_admin_maj on profils for update to authenticated using (est_admin()) with check (est_admin());
create policy quals_admin_lire on qualifications for select to authenticated using (est_admin());
create policy quals_admin_maj on qualifications for update to authenticated using (est_admin()) with check (est_admin());

create function public.trace_profil() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.id = auth.uid() and (new.role <> old.role or new.statut <> old.statut) then
    raise exception 'Vous ne pouvez pas modifier votre propre compte.' using errcode = '23514';
  end if;
  if auth.uid() is null then return new; end if; -- changement fait depuis la console Neon : pas d'auteur
  if new.statut <> old.statut then
    perform ecrire_journal('Compte ' || new.matricule || ' (' || new.grade || ' ' || new.nom_complet || ') : '
      || old.statut || ' → ' || new.statut || ' par ' || signature(auth.uid()));
  end if;
  if new.role <> old.role then
    perform ecrire_journal('Compte ' || new.matricule || ' : rôle ' || new.role || ' attribué par ' || signature(auth.uid()));
  end if;
  return new;
end $$;
create trigger trace_profil before update on profils for each row execute function trace_profil();
