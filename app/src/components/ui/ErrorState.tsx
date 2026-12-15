import { toAppError } from '@/lib/errors'
import { Button } from './Button'

export function ErrorState({ error, onRetry, retrying }: { error: unknown; onRetry?: () => void; retrying?: boolean }) {
  const { message } = toAppError(error)
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-card bg-surface px-6 py-10 text-center">
      <p className="font-medium text-danger">{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} loading={retrying}>
          Réessayer
        </Button>
      )}
    </div>
  )
}
