import { describe, expect, it } from 'vitest'
import { redigerReleve } from './releve.service'

describe('redigerReleve', () => {
  it('reprend postes, radios, vols, points à suivre et événements importants du jour', () => {
    const t = redigerReleve(
      {
        postes: [
          {
            code: 'FC',
            libelle: '',
            qualification: '',
            phases: '',
            controles: [],
            prise: {
              id: '1',
              profil_id: 'p',
              debut: '',
              arme_le: null,
              defaut_motif: 'Écran HS',
              defaut_le: 'x',
              titulaire: { grade: 'Ltt', nom_complet: 'Diop' },
              coches: [],
            },
          },
          { code: 'MC', libelle: '', qualification: '', phases: '', controles: [], prise: null },
        ],
        radios: [{ code: 'VHF1', etat: 'panne', observation: 'Souffle', controle_le: null, controleur: null }],
        vols: [
          {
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
            h_att: null,
            fpl: 'Reçu',
            phase: 'À venir',
          },
        ],
        journal: [
          {
            id: 1,
            horodatage: '2026-12-15T14:00:00Z',
            type: 'auto',
            texte: 'DÉTRESSE ouverte',
            important: true,
            auteur: null,
          },
          { id: 2, horodatage: '2026-12-14T14:00:00Z', type: 'auto', texte: 'Hier', important: true, auteur: null },
        ],
        aSuivre: 'Rappeler le SMO',
      },
      new Date('2026-12-15T18:00:00Z'),
    )
    expect(t).toContain('- FC : DÉFAUT (Ltt Diop) — Écran HS')
    expect(t).toContain('- MC : libre')
    expect(t).toContain('- VHF1 : PANNE — Souffle')
    expect(t).toContain('SNAF12 GOOY→GOGS : À venir (RETARD)')
    expect(t).toContain('Rappeler le SMO')
    expect(t).toContain('1400Z DÉTRESSE ouverte')
    expect(t).not.toContain('Hier')
  })
})
