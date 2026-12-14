import Link from 'next/link'
import { ClipboardList, CheckCircle } from 'lucide-react'

export interface TasksWidgetProps {
  tasks: Array<{
    id: string
    label: string
    count: number
    href: string
  }>
  delay?: number
}

export default function TasksWidget({ tasks, delay = 160 }: TasksWidgetProps) {
  const totalTasksCount = tasks.reduce((sum, t) => sum + t.count, 0)
  const isZen = totalTasksCount === 0

  return (
    <div
      className="tasks-kpi-card"
      style={{ animationDelay: `${delay}ms` }}
    >
      {/* Icon */}
      <div className="tasks-kpi-icon">
        <ClipboardList size={18} strokeWidth={2} />
      </div>

      {/* Label */}
      <p className="tasks-kpi-label">Tareas pendientes</p>

      {/* Primary Metric */}
      <div className="tasks-kpi-primary">
        <span className="tasks-kpi-number">{totalTasksCount}</span>
        <span className="tasks-kpi-suffix">
          {totalTasksCount === 1 ? 'tarea operativa' : 'tareas operativas'}
        </span>
      </div>

      {/* Detail / Tasks List */}
      <div className="tasks-kpi-details-container">
        {isZen ? (
          <div className="tasks-zen-row">
            <CheckCircle size={13} className="tasks-zen-icon" strokeWidth={2.5} />
            <span className="tasks-zen-text">¡Todo al día! Sin pendientes</span>
          </div>
        ) : (
          <div className="tasks-list-container">
            {tasks.map(task => (
              <Link key={task.id} href={task.href} className="tasks-row-item">
                <span className="tasks-row-badge">{task.count}</span>
                <span className="tasks-row-label">{task.label}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <style>{`
        @keyframes tasks-fade-up {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: none; }
        }

        .tasks-kpi-card {
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 16px;
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          box-shadow: var(--vp-shadow-sm);
          animation: tasks-fade-up 0.45s both;
          transition: border-color var(--vp-t-med), box-shadow var(--vp-t-med), transform var(--vp-t-fast);
          min-height: 154px;
          box-sizing: border-box;
        }
        .tasks-kpi-card:hover {
          border-color: var(--vp-brand);
          box-shadow: 0 6px 20px var(--vp-brand-soft);
          transform: translateY(-2px);
        }

        .tasks-kpi-icon {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 8px;
          flex-shrink: 0;
        }

        .tasks-kpi-label {
          font-family: var(--vp-font-body);
          font-size: 11px;
          font-weight: 600;
          color: var(--vp-muted);
          text-transform: uppercase;
          letter-spacing: 0.07em;
          margin: 0 0 6px;
        }

        .tasks-kpi-primary {
          display: flex;
          align-items: baseline;
          gap: 6px;
        }
        .tasks-kpi-number {
          font-family: var(--vp-font-display);
          font-size: 32px;
          font-weight: 700;
          color: var(--vp-ink);
          line-height: 1;
          letter-spacing: -0.02em;
        }
        .tasks-kpi-suffix {
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 500;
          color: var(--vp-muted);
        }

        /* Tasks Details container */
        .tasks-kpi-details-container {
          margin-top: auto;
          display: flex;
          flex-direction: column;
        }

        .tasks-list-container {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .tasks-row-item {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          text-decoration: none;
          font-family: var(--vp-font-body);
          font-size: 11px;
          font-weight: 600;
          padding: 3px 9px;
          border-radius: 100px;
          width: fit-content;
          margin-top: 6px;
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
          transition: transform var(--vp-t-fast), filter var(--vp-t-fast);
        }
        .tasks-row-item:hover {
          filter: brightness(0.95);
          transform: translateY(-1px);
        }

        .tasks-row-badge {
          font-weight: 800;
        }

        .tasks-row-label {
          font-weight: 600;
        }

        /* Zen State (0 pending) */
        .tasks-zen-row {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #10b981; /* Emerald green */
        }
        .tasks-zen-icon {
          flex-shrink: 0;
        }
        .tasks-zen-text {
          font-family: var(--vp-font-body);
          font-size: 12px;
          font-weight: 500;
        }

        @media (max-width: 640px) {
          .tasks-kpi-card {
            padding: 12px 14px;
            gap: 2px;
            border-radius: 12px;
            min-height: auto;
          }
          .tasks-kpi-icon {
            width: 28px;
            height: 28px;
            border-radius: 8px;
            margin-bottom: 4px;
          }
          .tasks-kpi-icon svg {
            width: 14px;
            height: 14px;
          }
          .tasks-kpi-label {
            font-size: 9.5px;
            margin-bottom: 2px;
          }
          .tasks-kpi-number {
            font-size: 24px;
          }
          .tasks-kpi-suffix {
            font-size: 11.5px;
          }
          .tasks-row-item {
            font-size: 10px;
            padding: 2px 7px;
            margin-top: 4px;
          }
          .tasks-zen-text {
            font-size: 11px;
          }
        }
      `}</style>
    </div>
  )
}
