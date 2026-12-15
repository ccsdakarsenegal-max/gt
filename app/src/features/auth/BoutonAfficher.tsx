/** Bouton « Afficher / Masquer » placé dans un champ mot de passe. */
export function BoutonAfficher({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={visible}
      className="h-10 rounded-[9px] px-3.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-brand"
    >
      {visible ? 'Masquer' : 'Afficher'}
    </button>
  )
}
