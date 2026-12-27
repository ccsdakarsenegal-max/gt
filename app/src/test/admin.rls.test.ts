// @vitest-environment node
// Règles d'administration (RLS + triggers) sur un vrai Postgres embarqué : toutes les migrations sont appliquées,
// puis chaque requête part avec le rôle « authenticated » et l'identité d'une personne, comme via la Data API.
import { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { MOTIFS } from '@/services/admin.service'
import { ESCADRONS_SECOURS } from '@/services/escadrons.service'

const MIGRATIONS = import.meta.glob<string>('/db/migrations/*.sql', { query: '?raw', import: 'default', eager: true })
const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`
const ADMIN = id(1)
const OPERATEUR = id(2)
const ATTENTE = id(3)
const CHEF = id(4)
const NOUVEAU = id(5)

let db: PGlite

/** Exécute une requête en tant que `qui` ; renvoie les lignes. */
async function en<T = Record<string, unknown>>(qui: string, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.uid', $1, true)`, [qui])
    await tx.exec('set local role authenticated')
    return (await tx.query<T>(sql, params)).rows
  })
}
const journal = async () =>
  (await db.query<{ texte: string }>('select texte from journal order by id')).rows.map((r) => r.texte)
const inscrire = (qui: string, matricule: string) =>
  en(qui, `insert into profils (id, matricule, grade, nom_complet, unite) values ($1, $2, 'Sgt', 'Nouveau', 'CCS')`, [
    qui,
    matricule,
  ])

beforeEach(async () => {
  db = new PGlite()
  await db.exec(`create role authenticated; create schema auth; grant usage on schema auth to authenticated;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;`)
  for (const f of Object.keys(MIGRATIONS).sort()) await db.exec(MIGRATIONS[f])
  await db.exec(`insert into profils (id, matricule, grade, nom_complet, unite, statut, role) values
      ('${ADMIN}', 'A1', 'Cne', 'Admin', 'CCS', 'actif', 'admin'),
      ('${OPERATEUR}', 'O1', 'Ltt', 'Diop', 'CCS', 'actif', 'operateur'),
      ('${ATTENTE}', 'W1', 'Sgt', 'Fall', 'CCS', 'en_attente', 'operateur'),
      ('${CHEF}', 'C1', 'Cdt', 'Sarr', 'CCS', 'actif', 'chef_de_salle');
    insert into qualifications values ('${OPERATEUR}', 'FC', true), ('${ATTENTE}', 'AC', false);`)
}, 60_000)

describe('invitations', () => {
  const inviter = (qui: string, matricule = 'n 77', role = 'operateur') =>
    en(qui, 'insert into invitations (matricule, role) values ($1, $2)', [matricule, role])

  it('réservées à l’admin : ni lecture ni création par un opérateur, un chef ou un compte en attente', async () => {
    await inviter(ADMIN)
    for (const qui of [OPERATEUR, CHEF, ATTENTE]) {
      await expect(inviter(qui, 'X99')).rejects.toThrow(/row-level security/)
      expect(await en(qui, 'select * from invitations')).toHaveLength(0)
      expect(await en(qui, 'update invitations set annulee_le = now() returning matricule')).toHaveLength(0)
    }
    expect(await en(ADMIN, 'select matricule from invitations')).toEqual([{ matricule: 'N77' }])
  })

  it('ne donne jamais le rôle admin et refuse un matricule déjà inscrit', async () => {
    await expect(inviter(ADMIN, 'X1', 'admin')).rejects.toThrow(/rôle administrateur/)
    await expect(inviter(ADMIN, 'w1')).rejects.toThrow(/déjà un compte/)
  })

  it('active le compte à l’inscription, une seule fois, sans tenir compte de la casse', async () => {
    await inviter(ADMIN, 'n77', 'chef_de_salle')
    await inscrire(NOUVEAU, 'n77')
    const [p] = (await db.query(`select statut, role from profils where id = '${NOUVEAU}'`)).rows
    expect(p).toEqual({ statut: 'actif', role: 'chef_de_salle' })
    await expect(en(ADMIN, 'update invitations set annulee_le = now()')).rejects.toThrow(/déjà été utilisée/)
  })

  it('annulée ou expirée, elle n’active plus rien ; renouvelée, elle repart pour 7 jours', async () => {
    await inviter(ADMIN)
    await en(ADMIN, 'update invitations set annulee_le = now()')
    await inscrire(NOUVEAU, 'N77')
    const statut = async (qui: string) =>
      (await db.query<{ statut: string }>('select statut from profils where id = $1', [qui])).rows[0].statut
    expect(await statut(NOUVEAU)).toBe('en_attente')

    await inviter(ADMIN, 'N88')
    await db.exec(`update invitations set expire_le = now() - interval '1 day' where matricule = 'N88'`)
    await inscrire(id(6), 'N88')
    expect(await statut(id(6))).toBe('en_attente')

    await inviter(ADMIN, 'N99')
    await db.exec(`update invitations set expire_le = now() - interval '1 day' where matricule = 'N99'`)
    await en(ADMIN, `update invitations set annulee_le = null where matricule = 'N99'`)
    await inscrire(id(7), 'N99')
    expect(await statut(id(7))).toBe('actif')
  })

  it('trace chaque action sans montrer le matricule entier à la salle', async () => {
    await inviter(ADMIN, 'SECRET42')
    await en(ADMIN, 'update invitations set annulee_le = now()')
    const l = await journal()
    expect(l).toEqual([
      'Invitation …42 (operateur) créée par Cne Admin',
      'Invitation …42 (operateur) annulée par Cne Admin',
    ])
  })

  it('une personne invitée ne peut plus se confirmer une qualification après son inscription', async () => {
    await inviter(ADMIN)
    await inscrire(NOUVEAU, 'N77')
    const declarer = (poste: string) =>
      en(NOUVEAU, 'insert into qualifications (profil_id, poste) values ($1, $2)', [NOUVEAU, poste])
    await declarer('FC')
    await db.exec(`update invitations set utilisee_le = now() - interval '1 hour'`)
    await declarer('MC')
    expect(
      (await db.query(`select poste, confirmee from qualifications where profil_id = '${NOUVEAU}' order by poste`))
        .rows,
    ).toEqual([
      { poste: 'FC', confirmee: true },
      { poste: 'MC', confirmee: false },
    ])
  })
})

it('matricule unique sans tenir compte de la casse', async () => {
  await expect(inscrire(NOUVEAU, 'o1')).rejects.toThrow(/profils_matricule_sans_casse/)
})

it('historique : un nom piégé ne fait pas passer un armement pour une libération', async () => {
  const trouver = async () =>
    (await db.query('select texte from journal where texte like any ($1)', [MOTIFS.postes])).rows
  await db.exec(`update profils set nom_complet = 'X libéré par Y' where id = '${OPERATEUR}'`)
  await en(OPERATEUR, `insert into prises_de_service (poste_code) values ('FC')`)
  await en(OPERATEUR, 'update prises_de_service set fin = now()')
  expect(await trouver()).toHaveLength(0)
  await en(OPERATEUR, `insert into prises_de_service (poste_code) values ('FC')`)
  await en(ADMIN, `update prises_de_service set fin = now(), liberation_motif = 'oubli' where fin is null`)
  expect(await trouver()).toHaveLength(1)
})

describe('libération d’un poste', () => {
  const liberer = (qui: string, motif: string | null) =>
    en(qui, 'update prises_de_service set fin = now(), liberation_motif = $1 where fin is null returning id', [motif])
  beforeEach(() => en(OPERATEUR, `insert into prises_de_service (poste_code) values ('FC')`))

  it('par l’admin, avec motif, tracée ; le poste redevient libre', async () => {
    await expect(liberer(ADMIN, null)).rejects.toThrow(/motif/)
    await expect(liberer(ADMIN, ' x ')).rejects.toThrow()
    expect(await liberer(ADMIN, 'Compte oublié')).toHaveLength(1)
    expect((await journal()).at(-1)).toBe('Poste FC libéré par Cne Admin (tenu par Ltt Diop) : Compte oublié')
    await en(OPERATEUR, `insert into prises_de_service (poste_code) values ('FC')`)
  })

  it('impossible pour un chef de salle ou un compte en attente', async () => {
    expect(await liberer(CHEF, 'essai')).toHaveLength(0)
    expect(await liberer(ATTENTE, 'essai')).toHaveLength(0)
  })

  it('l’admin ne peut ni armer ni mettre en défaut le poste d’un autre', async () => {
    await expect(en(ADMIN, 'update prises_de_service set arme_le = now()')).rejects.toThrow(/interdite/)
    await expect(en(ADMIN, `update prises_de_service set defaut_motif = 'panne'`)).rejects.toThrow(/interdite/)
  })

  it('le titulaire quitte toujours son poste, et la relève libère toujours tous les postes', async () => {
    await en(OPERATEUR, 'update prises_de_service set fin = now()')
    expect((await journal()).at(-1)).toBe('Poste FC quitté par Ltt Diop')
    await en(OPERATEUR, `insert into prises_de_service (poste_code) values ('FC')`)
    await en(CHEF, `insert into releves (contenu) values ('Compte rendu de relève')`)
    expect((await db.query('select 1 from prises_de_service where fin is null')).rows).toHaveLength(0)
  })

  it('désactiver un compte libère son poste', async () => {
    await en(ADMIN, `update profils set statut = 'desactive' where id = $1`, [OPERATEUR])
    expect(await journal()).toContain('Poste FC libéré par Cne Admin (tenu par Ltt Diop) : compte désactivé')
  })
})

describe('comptes', () => {
  it('un admin ne change ni son rôle ni son statut', async () => {
    await expect(en(ADMIN, `update profils set role = 'operateur' where id = $1`, [ADMIN])).rejects.toThrow(/propre/)
    await expect(en(ADMIN, `update profils set statut = 'desactive' where id = $1`, [ADMIN])).rejects.toThrow(/propre/)
  })

  it('correction de la fiche : admin seulement, tracée, jamais le matricule', async () => {
    const corriger = (qui: string) =>
      en(qui, `update profils set grade = 'Cne', nom_complet = ' Diop M. ' where id = $1 returning id`, [OPERATEUR])
    expect(await corriger(OPERATEUR)).toHaveLength(0)
    expect(await corriger(ADMIN)).toHaveLength(1)
    expect((await journal()).at(-1)).toBe(
      'Compte O1 : fiche corrigée (grade Ltt → Cne, nom Diop → Diop M.) par Cne Admin',
    )
    await expect(en(ADMIN, `update profils set matricule = 'Z' where id = $1`, [OPERATEUR])).rejects.toThrow(
      /permission denied/,
    )
    await expect(en(ADMIN, `update profils set unite = ' ' where id = $1`, [OPERATEUR])).rejects.toThrow(/longueurs/)
  })

  it('qualification : ajout par l’admin seulement ; ajout, confirmation et retrait tracés', async () => {
    const ajouter = (qui: string) =>
      en(qui, `insert into qualifications (profil_id, poste, confirmee) values ($1, 'MC', true)`, [OPERATEUR])
    await expect(ajouter(OPERATEUR)).rejects.toThrow(/row-level security/)
    await expect(ajouter(CHEF)).rejects.toThrow(/row-level security/)
    await ajouter(ADMIN)
    await en(ADMIN, `update qualifications set confirmee = false where profil_id = $1`, [OPERATEUR])
    await en(ADMIN, `update qualifications set confirmee = true where profil_id = $1`, [ATTENTE])
    expect(await journal()).toEqual([
      'Compte O1 : qualification ajoutée MC par Cne Admin',
      'Compte O1 : qualification retirée FC, MC par Cne Admin',
      'Compte W1 : qualification confirmée AC par Cne Admin',
    ])
  })
})

describe('escadrons', () => {
  const ajouter = (qui: string, nom: string) => en(qui, 'insert into escadrons (nom) values ($1)', [nom])
  const noms = async (qui: string) =>
    (await en<{ nom: string }>(qui, 'select nom from escadrons where actif order by ordre, nom')).map((e) => e.nom)

  it('l’admin ajoute, renomme et masque ; chaque action est tracée et retrouvée dans l’historique', async () => {
    await ajouter(ADMIN, '  HELICO   1 ')
    expect(await noms(OPERATEUR)).toEqual([...ESCADRONS_SECOURS.slice(0, -1), 'HELICO 1', 'Autre'])
    await en(ADMIN, `update escadrons set nom = 'HELICO' where nom = 'HELICO 1'`)
    await en(ADMIN, `update escadrons set actif = false where nom = 'HELICO'`)
    await en(ADMIN, `update escadrons set actif = true where nom = 'HELICO'`)
    const traces = [
      'Escadron HELICO 1 ajouté par Cne Admin',
      'Escadron HELICO renommé (avant : HELICO 1) par Cne Admin',
      'Escadron HELICO masqué par Cne Admin',
      'Escadron HELICO remis dans la liste par Cne Admin',
    ]
    expect(await journal()).toEqual(traces)
    expect((await db.query('select 1 from journal where texte like any ($1)', [MOTIFS.escadrons])).rows).toHaveLength(4)
  })

  it('les autres lisent sans rien changer ; un compte en attente ne lit rien ; personne ne supprime', async () => {
    for (const qui of [OPERATEUR, CHEF, ATTENTE]) {
      await expect(ajouter(qui, 'PIRATE')).rejects.toThrow(/row-level security/)
      expect(await en(qui, `update escadrons set nom = 'PIRATE' returning id`)).toHaveLength(0)
    }
    expect(await noms(ATTENTE)).toEqual([])
    await expect(en(ADMIN, 'delete from escadrons')).rejects.toThrow(/permission denied/)
  })

  it('refuse un doublon (casse ignorée), un nom vide et le masquage du dernier', async () => {
    await expect(ajouter(ADMIN, 'chasse')).rejects.toThrow(/escadrons_nom_sans_casse/)
    await expect(ajouter(ADMIN, '   ')).rejects.toThrow(/2 à 30/)
    await en(ADMIN, `update escadrons set actif = false where nom <> 'BAT'`)
    await expect(en(ADMIN, `update escadrons set actif = false where nom = 'BAT'`)).rejects.toThrow(/au moins un/)
  })

  it('renommer un escadron ne réécrit pas les vols déjà saisis', async () => {
    await en(
      OPERATEUR,
      `insert into vols (escadron, indicatif, depart, arrivee, h_dep) values ('CHASSE', 'FIC1', 'GOOY', 'GOBD', '10:00')`,
    )
    await en(ADMIN, `update escadrons set nom = 'CHASSE 2' where nom = 'CHASSE'`)
    expect((await db.query('select escadron from vols')).rows).toEqual([{ escadron: 'CHASSE' }])
  })
})
