// Sync status (SPEC §2b): "Synced", "Syncing…", "Offline, will sync later". Hidden when there is no sync server.
import { syncNow, useSyncStatus, type SyncState } from '../lib/sync'

const text: Record<Exclude<SyncState, 'local'>, string> = {
  syncing: 'Syncing…',
  synced: 'Synced',
  offline: 'Offline, will sync later',
  signin: 'Signed out: reload to sign in',
  error: "Couldn't sync, retrying",
}
const dot: Record<Exclude<SyncState, 'local'>, string> = {
  syncing: 'bg-ink-soft animate-pulse',
  synced: 'bg-eg',
  offline: 'bg-ink-soft/50',
  signin: 'bg-kw',
  error: 'bg-kw',
}

export function SyncBadge({ className = '' }: { className?: string }) {
  const { state } = useSyncStatus()
  if (state === 'local') return null
  const label = text[state]
  return (
    <button
      type="button"
      onClick={() => (state === 'signin' ? location.reload() : void syncNow())}
      title={state === 'signin' ? 'Reload to sign in' : 'Sync now'}
      className={`flex min-h-9 items-center gap-2 rounded-[10px] px-3 text-[13px] text-ink-soft hover:text-ink ${className}`}
    >
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${dot[state]}`} />
      <span aria-live="polite">{label}</span>
    </button>
  )
}
