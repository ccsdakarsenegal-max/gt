// @vitest-environment node
// Migrations réelles (001 → 010) sur un Postgres embarqué : droits sur la feuille de route.
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

const migrations = import.meta.glob<string>('../../db/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const CHEF = '00000000-0000-0000-0000-000000000001'
const OPERATEUR = '00000000-0000-0000-0000-000000000002'
let db: PGlite

const en = async (id: string, sql: string) => {
  await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role authenticated`)
  return (await db.query<Record<string, unknown>>(sql)).rows
}

beforeAll(async () => {
  db = await PGlite.create()
  await db.exec(`
    create role authenticated;
    create schema auth;
    grant usage on schema auth to authenticated;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;`)
  for (const f of Object.keys(migrations).sort()) await db.exec(migrations[f]!)
  await db.exec(`
    insert into profils (id, matricule, grade, nom_complet, unite, statut, role) values
      ('${CHEF}', '1', 'Ltt', 'Fictif', 'CCS', 'actif', 'chef_de_salle'),
      ('${OPERATEUR}', '2', 'Sgt', 'Fictif', 'CCS', 'actif', 'operateur');`)
})

describe('feuille de route : droits', () => {
  it('le chef de salle écrit ; l’auteur est posé par la base', async () => {
    await en(CHEF, "insert into axes (titre) values ('Axe fictif')")
    await en(CHEF, "insert into notes (texte, cree_par) values ('Note fictive', '" + OPERATEUR + "')")
    expect(await en(CHEF, 'select cree_par from notes')).toEqual([{ cree_par: CHEF }])
  })

  it('l’opérateur lit mais ne crée ni ne modifie rien, et personne ne supprime', async () => {
    expect(await en(OPERATEUR, 'select titre from axes')).toHaveLength(1)
    await expect(en(OPERATEUR, "insert into axes (titre) values ('Autre')")).rejects.toThrow(/row-level security/)
    expect(await en(OPERATEUR, 'update axes set avancement = 50 returning id')).toHaveLength(0)
    await expect(en(CHEF, 'delete from notes')).rejects.toThrow(/permission denied/)
  })
})
