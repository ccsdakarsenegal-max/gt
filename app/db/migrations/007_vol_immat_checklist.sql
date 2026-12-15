-- 007 : immatriculation des vols ; check-list complète comme en v1
-- (« Qualification valide » et « Inscrit au cahier de marche » en tête de chaque poste).

alter table public.vols
  add column immatriculation text not null default '' check (length(immatriculation) <= 15);

insert into public.controles (poste_code, ordre, libelle)
select code, o.ordre, o.libelle
from public.postes
cross join (values (-1, 'Qualification valide'), (0, 'Inscrit au cahier de marche')) as o (ordre, libelle)
where not exists (
  select 1 from public.controles c where c.poste_code = postes.code and c.libelle = o.libelle
);
