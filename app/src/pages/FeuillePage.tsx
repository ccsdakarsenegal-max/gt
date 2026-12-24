import { useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Alerte, Button, Card, EmptyState, Input, QueryState, Select, SkeletonText } from '@/components/ui'
import { CarteAxe } from '@/features/feuille/CarteAxe'
import { Pastille } from '@/features/salle/Pastille'
import { useAxes, useCreerAxe, useCreerNote, useMajNote, useNotes } from '@/hooks/useFeuille'
import { jourCourt } from '@/lib/temps'
import { echue, noteOuverte, STATUTS, type Axe, type Note, type Statut } from '@/services/feuille.service'
import type { Moi } from '@/services/session.service'

function NouvelAxeForm() {
  const creer = useCreerAxe()
  const [f, setF] = useState({ titre: '', responsable: '', echeance: '' })
  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    creer.mutate(f, { onSuccess: () => setF({ titre: '', responsable: '', echeance: '' }) })
  }
  return (
    <Card>
      <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end">
        <Input
          label="Nouvel axe"
          value={f.titre}
          maxLength={200}
          onChange={(e) => setF({ ...f, titre: e.target.value })}
        />
        <Input
          label="Responsable"
          value={f.responsable}
          maxLength={80}
          onChange={(e) => setF({ ...f, responsable: e.target.value })}
        />
        <Input
          label="Échéance"
          type="date"
          value={f.echeance}
          onChange={(e) => setF({ ...f, echeance: e.target.value })}
        />
        <Button type="submit" className="h-12" loading={creer.isPending}>
          Ajouter l’axe
        </Button>
      </form>
      {creer.isError && <Alerte className="mt-3">{creer.error.message}</Alerte>}
    </Card>
  )
}

const VIDE = { texte: '', responsable: '', echeance: '', haute: false, axe_id: '' }

function NouvelleNoteForm({ axes }: { axes: Axe[] }) {
  const creer = useCreerNote()
  const [f, setF] = useState(VIDE)
  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    creer.mutate(f, { onSuccess: () => setF(VIDE) })
  }
  return (
    <Card>
      <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Input
            label="Nouvelle note ou action"
            value={f.texte}
            maxLength={1000}
            onChange={(e) => setF({ ...f, texte: e.target.value })}
          />
        </div>
        <Input
          label="Responsable"
          value={f.responsable}
          maxLength={80}
          onChange={(e) => setF({ ...f, responsable: e.target.value })}
        />
        <Input
          label="Échéance"
          type="date"
          value={f.echeance}
          onChange={(e) => setF({ ...f, echeance: e.target.value })}
        />
        <Select label="Axe" value={f.axe_id} onChange={(e) => setF({ ...f, axe_id: e.target.value })}>
          <option value="">Aucun</option>
          {axes.map((a) => (
            <option key={a.id} value={a.id}>
              {a.titre}
            </option>
          ))}
        </Select>
        <label className="flex h-12 items-center gap-2 self-end text-sm font-semibold">
          <input
            type="checkbox"
            className="size-5 accent-brand"
            checked={f.haute}
            onChange={(e) => setF({ ...f, haute: e.target.checked })}
          />
          Priorité haute
        </label>
        <Button type="submit" loading={creer.isPending} className="sm:justify-self-start">
          Ajouter la note
        </Button>
      </form>
      {creer.isError && <Alerte className="mt-3">{creer.error.message}</Alerte>}
    </Card>
  )
}

function LigneNote({ n, axe, chef }: { n: Note; axe?: string; chef: boolean }) {
  const maj = useMajNote()
  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center gap-2">
        {noteOuverte(n) && echue(n.echeance) && <Pastille ton="rouge">En retard</Pastille>}
        {noteOuverte(n) && n.haute && <Pastille ton="noir">Haute</Pastille>}
        <span className="text-sm break-words">{n.texte}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-text-muted">
          {[n.responsable, n.echeance && `échéance ${jourCourt(n.echeance)}`, axe].filter(Boolean).join(' · ')}
        </p>
        {chef ? (
          <select
            aria-label={`Statut : ${n.texte}`}
            className="h-11 rounded-control bg-muted px-3 text-sm"
            value={n.statut}
            disabled={maj.isPending}
            onChange={(e) => maj.mutate({ id: n.id, statut: e.target.value as Statut })}
          >
            {STATUTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        ) : (
          <Pastille>{n.statut}</Pastille>
        )}
      </div>
      {maj.isError && <Alerte>{maj.error.message}</Alerte>}
    </li>
  )
}

export function FeuillePage() {
  const moi = useOutletContext<Moi>()
  const chef = moi.role === 'chef_de_salle' || moi.role === 'admin'
  const axes = useAxes()
  const notes = useNotes()
  const [closes, setCloses] = useState(false)
  const attente = (
    <Card>
      <SkeletonText lines={4} />
    </Card>
  )
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-[650] tracking-[-0.02em]">Feuille de route</h1>
        <p className="mt-1 text-sm text-text-muted">
          Axes et actions suivis par le chef de salle. Rien ne se supprime : un axe s’archive, une note se clôt.
        </p>
      </div>
      {chef && <NouvelAxeForm />}
      <QueryState
        query={axes}
        skeleton={attente}
        isEmpty={(l) => l.length === 0}
        empty={<EmptyState title="Aucun axe" description="Saisissez les axes de votre feuille de route." />}
      >
        {(liste) => (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {liste.map((a) => (
              <CarteAxe key={a.id} a={a} chef={chef} />
            ))}
          </div>
        )}
      </QueryState>
      <h2 className="text-base font-semibold">Notes et actions</h2>
      {chef && <NouvelleNoteForm axes={axes.data ?? []} />}
      <QueryState
        query={notes}
        skeleton={attente}
        isEmpty={(l) => l.length === 0}
        empty={<EmptyState title="Aucune note" description="La première note apparaîtra ici." />}
      >
        {(liste) => (
          <Card>
            <label className="flex h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-5 accent-brand"
                checked={closes}
                onChange={(e) => setCloses(e.target.checked)}
              />
              Afficher les notes closes
            </label>
            <ul className="divide-y divide-border">
              {liste
                .filter((n) => closes || noteOuverte(n))
                .map((n) => (
                  <LigneNote key={n.id} n={n} chef={chef} axe={axes.data?.find((a) => a.id === n.axe_id)?.titre} />
                ))}
            </ul>
          </Card>
        )}
      </QueryState>
    </div>
  )
}
