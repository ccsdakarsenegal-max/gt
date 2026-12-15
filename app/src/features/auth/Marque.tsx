/** Logo + nom de l'application, en tête des écrans d'accès. */
export function Marque() {
  return (
    <div className="flex items-center gap-3">
      <div
        aria-hidden
        className="grid size-10 place-items-center rounded-[11px] bg-brand font-mono text-sm font-bold text-brand-foreground"
      >
        C
      </div>
      <div>
        <div className="text-[15px] font-[650]">Cidolfus</div>
        <div className="text-[13px] text-text-muted">CDACO / CCS Dakar</div>
      </div>
    </div>
  )
}
