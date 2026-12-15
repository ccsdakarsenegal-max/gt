-- Liens vers profils pour afficher l'auteur (grade, nom) d'une entrée ou d'un vol via la Data API.
alter table public.journal add constraint journal_auteur_fk foreign key (auteur_id) references public.profils (id);
alter table public.vols add constraint vols_cree_par_fk foreign key (cree_par) references public.profils (id);
alter table public.radios add constraint radios_controle_par_fk foreign key (controle_par) references public.profils (id);
