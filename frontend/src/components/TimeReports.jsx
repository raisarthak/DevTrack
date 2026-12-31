import { formatDuration } from '../utils/time'

function calculatePercentage(partSeconds, totalSeconds) {
  if (!totalSeconds || totalSeconds <= 0) return 0
  return Math.min(100, Math.round((partSeconds / totalSeconds) * 100))
}

export default function TimeReports({
  dailyReport = [],
  weeklyReport = [],
  analytics = null,
  loading = false,
  error = null,
  onRefresh,
}) {
  const summary = analytics?.summary || { totalEntries: 0, totalSeconds: 0 }
  const byProject = analytics?.byProject || []
  const byTask = analytics?.byTask || []

  const hasAnyData =
    summary.totalEntries > 0 ||
    dailyReport.length > 0 ||
    weeklyReport.length > 0 ||
    byProject.length > 0 ||
    byTask.length > 0

  return (
    <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Reports & Analytics
          </h2>
          <p className="text-xs text-slate-500">
            Summary of completed time entries across days, weeks, projects, and tasks
          </p>
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Refreshing...' : 'Refresh Reports'}
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {loading && !hasAnyData ? (
        <div className="py-8 text-center text-sm text-slate-500">
          Loading reports...
        </div>
      ) : !hasAnyData ? (
        <div className="py-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            No completed time entries to report yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Complete a timer session or log manual time to see your reports.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Total Tracked Time
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
                {formatDuration(summary.totalSeconds)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Total Completed Entries
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {summary.totalEntries}
              </p>
            </div>
          </div>

          {/* Daily & Weekly */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Daily Summary
              </h3>
              {dailyReport.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  No daily entries recorded.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {dailyReport.map((day) => (
                    <li
                      key={day.workDate}
                      className="flex items-center justify-between py-2 text-sm"
                    >
                      <span className="font-medium text-slate-700">
                        {day.workDate}
                      </span>
                      <div className="flex items-center gap-4">
                        <span className="text-xs text-slate-500">
                          {day.entryCount}{' '}
                          {day.entryCount === 1 ? 'entry' : 'entries'}
                        </span>
                        <span className="font-mono font-medium text-slate-900">
                          {formatDuration(day.totalSeconds)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Weekly Summary
              </h3>
              {weeklyReport.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  No weekly entries recorded.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {weeklyReport.map((week) => (
                    <li
                      key={week.weekStart}
                      className="flex items-center justify-between py-2 text-sm"
                    >
                      <span className="font-medium text-slate-700">
                        Week of {week.weekStart}
                      </span>
                      <div className="flex items-center gap-4">
                        <span className="text-xs text-slate-500">
                          {week.entryCount}{' '}
                          {week.entryCount === 1 ? 'entry' : 'entries'}
                        </span>
                        <span className="font-mono font-medium text-slate-900">
                          {formatDuration(week.totalSeconds)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Project & Task Distribution */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Project Distribution
              </h3>
              {byProject.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  No project time recorded.
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {byProject.map((item) => {
                    const pct = calculatePercentage(
                      item.totalSeconds,
                      summary.totalSeconds
                    )
                    return (
                      <li key={item.projectId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-800">
                            {item.projectName}
                          </span>
                          <span className="text-slate-600">
                            {item.entryCount}{' '}
                            {item.entryCount === 1 ? 'entry' : 'entries'} •{' '}
                            <span className="font-mono font-medium text-slate-900">
                              {formatDuration(item.totalSeconds)}
                            </span>{' '}
                            ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Task Distribution
              </h3>
              {byTask.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  No task time recorded.
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {byTask.map((item) => {
                    const pct = calculatePercentage(
                      item.totalSeconds,
                      summary.totalSeconds
                    )
                    return (
                      <li key={item.taskId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-800">
                            {item.taskTitle}
                          </span>
                          <span className="text-slate-600">
                            {item.entryCount}{' '}
                            {item.entryCount === 1 ? 'entry' : 'entries'} •{' '}
                            <span className="font-mono font-medium text-slate-900">
                              {formatDuration(item.totalSeconds)}
                            </span>{' '}
                            ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
