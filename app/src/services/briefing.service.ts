// Briefing journalier : ce que la salle doit savoir aujourd'hui, à partir des données déjà saisies.
import { echue, noteOuverte, type Axe, type Note } from './feuille.service'
import type { Entree } from './journal.service'
import { etatPoste, type Poste } from './postes.service'
import type { Radio } from './radios.service'
import { estEnRetard, trierVols, type Vol } from './vols.service'

export function preparerBriefing(
  d: { postes: Poste[]; radios: Radio[]; vols: Vol[]; journal: Entree[]; notes: Note[]; axes: Axe[] },
  maintenant = new Date(),
) {
  const vols = trierVols(d.vols.filter((v) => v.phase !== 'Annulé'))
  const depuis = maintenant.getTime() - 24 * 3_600_000
  return {
    jour: maintenant.toISOString().slice(0, 10),
    armes: d.postes.filter((p) => etatPoste(p) === 'arme').length,
    postes: d.postes,
    prioritaires: vols.filter((v) => v.tag === 'EVASAN' || v.tag === 'SAR'),
    vols,
    retards: vols.filter((v) => estEnRetard(v, maintenant)).length,
    radiosPanne: d.radios.filter((r) => r.etat === 'panne'),
    radiosNonVerifiees: d.radios.filter((r) => r.etat === 'non_verifiee'),
    notes: d.notes.filter(noteOuverte),
    notesEnRetard: d.notes.filter((n) => noteOuverte(n) && echue(n.echeance, maintenant)).length,
    axes: d.axes,
    evenements: d.journal
      .filter((e) => e.important && Date.parse(e.horodatage) >= depuis)
      .sort((a, b) => a.horodatage.localeCompare(b.horodatage)),
  }
}
