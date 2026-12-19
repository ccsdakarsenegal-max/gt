import type { Vol } from '@/services/vols.service'

/** Vol prévu le 15/12/2026, 1350Z → 1520Z, pour les tests. */
export const VOL: Vol = {
  id: 'v',
  jour: '2026-12-15',
  escadron: 'CHASSE',
  tag: '',
  indicatif: 'SNAF12',
  immatriculation: '',
  aeronef: '',
  mission: '',
  depart: 'GOOY',
  arrivee: 'GOGS',
  h_dep: '13:50:00',
  h_att: '15:20:00',
  fpl: 'Reçu',
  phase: 'À venir',
  decolle_le: null,
  atterri_le: null,
  dep_initial: null,
  retard_motif: '',
  arrivee_reelle: '',
  escale: null,
  escale_le: null,
  reparti_le: null,
  escales_s: 0,
  maj_le: '2026-12-15T10:00:00Z',
}
