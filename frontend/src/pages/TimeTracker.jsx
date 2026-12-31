import { useCallback, useEffect, useRef, useState } from 'react'
import ManualEntryModal from '../components/ManualEntryModal'
import TimeFilters from '../components/TimeFilters'
import TimeHistory from '../components/TimeHistory'
import TimeReports from '../components/TimeReports'
import TimerPanel from '../components/TimerPanel'
import { api } from '../services/api'

function TimeTracker({
  projects = [],
  tasks = [],
  activeTimer = null,
  timeEntries = [],
  loading = false,
  error = null,
  onFetchTimeEntries,
  onCreateManualEntry,
  onDeleteTimeEntry,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onStopTimer,
}) {
  const [appliedFilters, setAppliedFilters] = useState({})
  const [filterResetKey, setFilterResetKey] = useState(0)
  const [isManualModalOpen, setIsManualModalOpen] = useState(false)

  const [dailyReport, setDailyReport] = useState([])
  const [weeklyReport, setWeeklyReport] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [reportsLoading, setReportsLoading] = useState(false)
  const [reportsError, setReportsError] = useState(null)
  const reportsRequestIdRef = useRef(0)

  const fetchReports = useCallback(async () => {
    const requestId = ++reportsRequestIdRef.current
    setReportsLoading(true)
    try {
      const [dailyRes, weeklyRes, analyticsRes] = await Promise.all([
        api.getDailyTimeReport(),
        api.getWeeklyTimeReport(),
        api.getTimeAnalytics(),
      ])
      if (requestId !== reportsRequestIdRef.current) return
      setDailyReport(Array.isArray(dailyRes?.data) ? dailyRes.data : [])
      setWeeklyReport(Array.isArray(weeklyRes?.data) ? weeklyRes.data : [])
      setAnalytics(analyticsRes?.data || null)
      setReportsError(null)
    } catch (err) {
      if (requestId !== reportsRequestIdRef.current) return
      setReportsError(err?.message || 'Failed to load reports.')
    } finally {
      if (requestId === reportsRequestIdRef.current) {
        setReportsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    fetchReports()
  }, [fetchReports])

  const hasActiveFilters = Object.keys(appliedFilters).length > 0

  const handleApplyFilters = (filters) => {
    setAppliedFilters(filters)
    onFetchTimeEntries?.(filters)
  }

  const handleClearFilters = () => {
    setAppliedFilters({})
    setFilterResetKey((prev) => prev + 1)
    onFetchTimeEntries?.({})
  }

  const handleStopAndRefresh = async (id) => {
    await onStopTimer?.(id)
    fetchReports()
  }

  const handleCreateManualAndRefresh = async (payload) => {
    await onCreateManualEntry?.(payload, appliedFilters)
    fetchReports()
  }

  const handleDeleteAndRefresh = async (id) => {
    await onDeleteTimeEntry?.(id)
    fetchReports()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Time Tracker
          </h1>
          <p className="text-sm text-slate-500">
            Manage your live work timer and review tracked sessions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-slate-500">
            {loading
              ? 'Loading time tracker...'
              : `${timeEntries.length} recorded ${timeEntries.length === 1 ? 'entry' : 'entries'}`}
          </span>
          <button
            type="button"
            onClick={() => setIsManualModalOpen(true)}
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
          >
            + Log Manual Time
          </button>
        </div>
      </div>

      <TimerPanel
        projects={projects}
        tasks={tasks}
        activeTimer={activeTimer}
        onStartTimer={onStartTimer}
        onPauseTimer={onPauseTimer}
        onResumeTimer={onResumeTimer}
        onStopTimer={handleStopAndRefresh}
      />

      <TimeFilters
        key={filterResetKey}
        projects={projects}
        tasks={tasks}
        loading={loading}
        onApplyFilters={handleApplyFilters}
        onClearFilters={handleClearFilters}
      />

      <TimeHistory
        entries={timeEntries}
        projects={projects}
        tasks={tasks}
        loading={loading}
        error={error}
        hasActiveFilters={hasActiveFilters}
        onDeleteEntry={handleDeleteAndRefresh}
        onClearFilters={handleClearFilters}
      />

      <TimeReports
        dailyReport={dailyReport}
        weeklyReport={weeklyReport}
        analytics={analytics}
        loading={reportsLoading}
        error={reportsError}
        onRefresh={fetchReports}
      />

      <ManualEntryModal
        isOpen={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
        onCreateManualEntry={handleCreateManualAndRefresh}
        projects={projects}
        tasks={tasks}
      />
    </div>
  )
}

export default TimeTracker
