// @vitest-environment node
// Les vraies migrations (001 → 008) sur un Postgres embarqué : transitions, heures, report, minuit, correction, droits.
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  champsAction,
  compterEtats,
  derniereAction,
  etatVol,
  type Action,
  type LigneHistorique,
  type Saisie,
  type Vol,
} from '@/services/vols.service'

const migrations = import.meta.glob<string>('../../db/migrations/00[1-8]_*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const MOI = '00000000-0000-0000-0000-000000000001'
const INACTIF = '00000000-0000-0000-0000-000000000002'
const ANCIENS = ['À venir', 'Retardé', 'Décollé', 'Dérouté', 'Atterri', 'Annulé']
let db: PGlite

type Ligne = Record<string, unknown> & { id: string }
const en = (sql: string, params: unknown[] = []) => db.query<Ligne>(sql, params).then((r) => r.rows)
const connecter = (id: string) =>
  db.exec(`reset role; select set_config('test.uid', '${id}', false); set role authenticated`)
/** Prépare un état impossible à créer par l'app (hier, ancien vol…) : triggers coupés, en super-utilisateur. */
async function forcer(sql: string) {
  await db.exec(
    `reset role; set session_replication_role = replica; ${sql}; set session_replication_role = origin; set role authenticated`,
  )
}
const lire = async (id: string) => (await en(`select row_to_json(v) as v from vols v where id = $1`, [id]))[0]!.v as Vol

async function creer(jour = "(now() at time zone 'utc')::date", indicatif = 'SNAF12') {
  const [l] = await en(
    `insert into vols (jour, escadron, indicatif, depart, arrivee, h_dep, h_att)
     values (${jour}, 'CHASSE', '${indicatif}', 'GOOY', 'GOGS', '13:50', '15:20') returning id`,
  )
  return l!.id
}
/** Même requête que la Data API : UPDATE depuis un corps JSON. */
async function maj(id: string, champs: object) {
  const cols = Object.keys(champs)
  await en(
    `update vols set ${cols.map((c) => `${c} = b.${c}`).join(', ')}
     from (select * from json_populate_record(null::vols, $2::json)) b where vols.id = $1`,
    [id, JSON.stringify(champs)],
  )
}
const agir = async (id: string, a: Action, s?: Saisie) => maj(id, champsAction(await lire(id), a, s))
const histo = (id: string) =>
  en(`select * from vols_historique where vol_id = $1 order by id desc`, [id]) as unknown as Promise<LigneHistorique[]>
const suivis = async () => (await en('select row_to_json(v) as v from vols_suivis v')).map((l) => l.v as Vol)
const ilYA = (min: number) => new Date(Date.now() - min * 60_000).toISOString()

beforeAll(async () => {
  db = await PGlite.create()
  await db.exec(`
    create role authenticated;
    create schema auth;
    grant usage on schema auth to authenticated;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;`)
  const fichiers = Object.keys(migrations).sort()
  for (const f of fichiers.slice(0, -1)) await db.exec(migrations[f]!)
  await db.exec(`
    insert into profils (id, matricule, grade, nom_complet, unite, statut) values
      ('${MOI}', '1', 'Ltt', 'Diop', 'CCS', 'actif'), ('${INACTIF}', '2', 'Sgt', 'Ba', 'CCS', 'en_attente');
    select set_config('test.uid', '${MOI}', false);`)
  // Vols saisis avant la migration 008, un par phase, il y a 3 jours
  for (const p of ANCIENS)
    await db.exec(`insert into vols (jour, escadron, indicatif, depart, arrivee, h_dep, phase, maj_le)
      values (current_date - 3, 'BAT', 'VIEUX ${p}', 'GOOY', 'GOTT', '10:00', '${p}', now() - interval '3 days')`)
  await db.exec('alter table vols disable trigger trace_vol')
  await db.exec("update vols set maj_le = now() - interval '3 days'")
  await db.exec('alter table vols enable trigger trace_vol')
  await db.exec(migrations[fichiers.at(-1)!]!)
}, 60_000)

beforeEach(() => connecter(MOI))

describe('migration 008', () => {
  it('garde les anciens vols et ne remontre que ceux qui ne sont pas terminés', async () => {
    const vieux = (await en(`select phase from vols where indicatif like 'VIEUX%'`)).map((l) => l.phase)
    expect(vieux.sort()).toEqual([...ANCIENS].sort())
    const vus = (await suivis()).filter((v) => v.indicatif.startsWith('VIEUX')).map((v) => v.phase)
    expect(vus.sort()).toEqual(['Décollé', 'Dérouté', 'Retardé', 'À venir'].sort())
  })
  it('un ancien vol « Décollé » sans heure réelle peut atterrir', async () => {
    const [l] = await en(`select id from vols where indicatif = 'VIEUX Décollé'`)
    await agir(l!.id, 'atterrir')
    expect((await lire(l!.id)).atterri_le).not.toBeNull()
  })
})

describe('transitions', () => {
  it('décollage puis atterrissage, heures posées par le serveur', async () => {
    const id = await creer()
    await agir(id, 'decoller')
    expect(etatVol(await lire(id))).toBe('en-l-air')
    await agir(id, 'atterrir')
    const v = await lire(id)
    expect(v.phase).toBe('Atterri')
    expect(Math.abs(Date.parse(v.atterri_le!) - Date.now())).toBeLessThan(60_000)
  })

  it.each([
    ['À venir', 'Atterri'],
    ['À venir', 'Dérouté'],
    ['Retardé', 'Atterri'],
    ['Retardé', 'À venir'],
    ['Décollé', 'À venir'],
    ['Décollé', 'Annulé'],
    ['Décollé', 'Retardé'],
    ['Dérouté', 'Décollé'],
    ['Dérouté', 'Annulé'],
    ['Atterri', 'Décollé'],
    ['Atterri', 'À venir'],
    ['Annulé', 'À venir'],
    ['Annulé', 'Décollé'],
  ])('refuse %s → %s', async (de, vers) => {
    const id = await creer()
    await forcer(`update vols set phase = '${de}' where id = '${id}'`)
    await expect(maj(id, { phase: vers })).rejects.toThrow(`Transition interdite : ${de} → ${vers}`)
    expect((await lire(id)).phase).toBe(de)
  })

  it('refuse une heure future ou antérieure à l’étape précédente', async () => {
    const id = await creer()
    await expect(agir(id, 'decoller', { heure: ilYA(-10) })).rejects.toThrow('dans le futur')
    await agir(id, 'decoller', { heure: ilYA(30) })
    await expect(agir(id, 'atterrir', { heure: ilYA(40) })).rejects.toThrow('avant l')
    await agir(id, 'atterrir', { heure: ilYA(5) })
  })

  it('refuse de changer l’identité ou les heures réelles hors étape, et la suppression', async () => {
    const id = await creer()
    await expect(maj(id, { indicatif: 'PIRATE' })).rejects.toThrow('Modification interdite')
    await expect(maj(id, { decolle_le: ilYA(5) })).rejects.toThrow('Modification interdite')
    await expect(maj(id, { jour: '2026-01-01' })).rejects.toThrow('Modification interdite')
    await expect(en(`delete from vols where id = '${id}'`)).rejects.toThrow('permission denied')
  })

  it('escale : arrivée, redécollage, temps au sol déduit, pas de déroutement au sol', async () => {
    const id = await creer()
    await agir(id, 'decoller', { heure: ilYA(120) })
    await agir(id, 'escale', { terrain: 'goss', heure: ilYA(80) })
    expect(etatVol(await lire(id))).toBe('escale')
    await expect(maj(id, { phase: 'Dérouté' })).rejects.toThrow('en escale')
    await agir(id, 'redecoller', { heure: ilYA(50) })
    const v = await lire(id)
    expect(etatVol(v)).toBe('en-l-air')
    expect(v.escales_s).toBe(1800)
    await agir(id, 'escale', { terrain: 'GOTT', heure: ilYA(20) })
    await agir(id, 'terminer')
    const fin = await lire(id)
    expect([fin.phase, fin.arrivee_reelle, fin.atterri_le]).toEqual(['Atterri', 'GOTT', fin.escale_le])
    await expect(maj(id, { reparti_le: 'now' })).rejects.toThrow('pas en escale')
  })

  it('déroutement : nouveau terrain, entrée importante en main courante', async () => {
    const id = await creer(undefined, 'DEROUT1')
    await agir(id, 'decoller')
    await agir(id, 'derouter', { terrain: 'GOBD', h_att: '1600' })
    expect(await lire(id)).toMatchObject({
      phase: 'Dérouté',
      arrivee: 'GOGS',
      arrivee_reelle: 'GOBD',
      h_att: '16:00:00',
    })
    const [j] = await en(`select texte, important from journal where texte like 'Vol DEROUT1 : Décollé%'`)
    expect(j).toMatchObject({ important: true, texte: 'Vol DEROUT1 : Décollé → Dérouté vers GOBD, H/ATT 1600Z' })
  })
})

describe('report au lendemain et passage de minuit', () => {
  const demain = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)

  it('reste le même vol, retardé, avec sa nouvelle date et son départ initial', async () => {
    const id = await creer()
    await agir(id, 'retarder', { jour: demain(), h_dep: '0800', h_att: '0930', motif: 'Météo' })
    const v = await lire(id)
    expect(v).toMatchObject({ id, phase: 'Retardé', jour: demain(), h_dep: '08:00:00', retard_motif: 'Météo' })
    expect(v.dep_initial).toContain('T13:50:00')
    expect((await suivis()).some((x) => x.id === id)).toBe(true)
    await expect(maj(id, { phase: 'Retardé', jour: '2026-01-01' })).rejects.toThrow('après le départ prévu')
  })

  it('un vol d’hier reporté, en l’air ou atterri aujourd’hui reste visible ; terminé hier, non', async () => {
    const hier = "(now() at time zone 'utc')::date - 1"
    const ids: Record<string, string> = {}
    for (const n of ['enlair', 'oublie', 'atterri', 'vieilatterri', 'vieilannule']) ids[n] = await creer(hier, n)
    await agir(ids.enlair!, 'decoller', { heure: ilYA(60) })
    await agir(ids.atterri!, 'decoller', { heure: ilYA(60) })
    await agir(ids.atterri!, 'atterrir')
    await forcer(`
      update vols set phase = 'Atterri', atterri_le = date_trunc('day', now(), 'UTC') - interval '1 minute' where id = '${ids.vieilatterri}';
      update vols set phase = 'Annulé', maj_le = date_trunc('day', now(), 'UTC') - interval '1 minute' where id = '${ids.vieilannule}'`)
    const vus = new Set((await suivis()).map((v) => v.id))
    expect(
      Object.entries(ids)
        .filter(([, id]) => vus.has(id))
        .map(([n]) => n),
    ).toEqual(['enlair', 'oublie', 'atterri'])
  })

  it('les compteurs couvrent tous les vols suivis, une seule fois chacun', async () => {
    const vols = await suivis()
    expect(Object.values(compterEtats(vols)).reduce((a, b) => a + b)).toBe(vols.length)
  })
})

describe('historique et correction', () => {
  it('annule la dernière action, garde la trace, puis permet de refaire', async () => {
    const id = await creer(undefined, 'CORR1')
    await agir(id, 'decoller')
    await maj(id, { fpl: 'Vérifié' })
    const action = derniereAction(await histo(id))!
    expect(action.texte).toMatch(/^Décollé à/)
    await en(`select corriger_vol($1, 'Mauvais vol')`, [action.id])
    expect(await lire(id)).toMatchObject({ phase: 'À venir', decolle_le: null, fpl: 'Vérifié' })
    const h = await histo(id)
    expect(h).toHaveLength(4) // création, décollage, FPL, correction
    expect(h[0]!.texte).toContain('(Mauvais vol)')
    expect(derniereAction(h)).toBeUndefined()
    await expect(en(`select corriger_vol($1, 'Encore')`, [action.id])).rejects.toThrow('dernière action')
    const [j] = await en(`select count(*)::int as n from journal where texte like 'Vol CORR1 : correction%'`)
    expect(j!.n).toBe(1)
    await agir(id, 'decoller')
  })

  it('seule la dernière action se corrige, et le motif est obligatoire', async () => {
    const id = await creer()
    await agir(id, 'decoller')
    const decollage = derniereAction(await histo(id))!
    await agir(id, 'atterrir')
    await expect(en(`select corriger_vol($1, 'Erreur')`, [decollage.id])).rejects.toThrow('dernière action')
    await expect(en(`select corriger_vol($1, ' ')`, [derniereAction(await histo(id))!.id])).rejects.toThrow('Motif')
  })

  it('historique non modifiable ; un compte non actif ne voit et ne corrige rien', async () => {
    const id = await creer()
    await agir(id, 'decoller')
    const a = derniereAction(await histo(id))!
    await expect(en(`update vols_historique set texte = 'x'`)).rejects.toThrow('permission denied')
    await expect(en(`insert into vols_historique (vol_id, texte) values ('${id}', 'x')`)).rejects.toThrow(
      'permission denied',
    )
    await connecter(INACTIF)
    expect(await suivis()).toEqual([])
    expect(await histo(id)).toEqual([])
    await expect(en(`select corriger_vol($1, 'Erreur')`, [a.id])).rejects.toThrow('Compte inactif')
  })
})
