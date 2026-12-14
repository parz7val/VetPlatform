import type { ArticleStatus, VersionStatus } from '@/lib/knowledge/constants'
import { STATUS_META } from './utils'

export default function StatusBadge({ status }: { status: ArticleStatus | VersionStatus }) {
  const meta = STATUS_META[status]
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.className}`}>
      {meta.label}
    </span>
  )
}
