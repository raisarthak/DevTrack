import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import TimeReports from './TimeReports'
import TimeTracker from '../pages/TimeTracker'
import { api } from '../services/api'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const sampleDaily = [
  { workDate: '2026-12-31', entryCount: 2, totalSeconds: 5400 },
  { workDate: '2026-12-30', entryCount: 1, totalSeconds: 1800 },
]

const sampleWeekly = [
  { weekStart: '2026-12-28', entryCount: 3, totalSeconds: 7200 },
]

const sampleAnalytics = {
  summary: { totalEntries: 3, totalSeconds: 7200 },
  byProject: [
    { projectId: 'p1', projectName: 'DevTrack', entryCount: 2, totalSeconds: 5400 },
    { projectId: 'p2', projectName: 'Portfolio', entryCount: 1, totalSeconds: 1800 },
  ],
  byTask: [
    { taskId: 't1', taskTitle: 'Build Reports', entryCount: 2, totalSeconds: 5400 },
  ],
}

describe('TimeReports', () => {
  it('renders summary, daily, weekly, project, and task distributions with percentages', () => {
    render(
      <TimeReports
        dailyReport={sampleDaily}
        weeklyReport={sampleWeekly}
        analytics={sampleAnalytics}
      />
    )

    expect(screen.getAllByText('02:00:00').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('2026-12-31')).toBeInTheDocument()
    expect(screen.getByText('Week of 2026-12-28')).toBeInTheDocument()
    expect(screen.getByText('DevTrack')).toBeInTheDocument()
    expect(screen.getAllByText(/75%/).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/25%/)).toBeInTheDocument()
    expect(screen.getByText('Build Reports')).toBeInTheDocument()
  })

  it('guards against totalSeconds === 0 without NaN or Infinity', () => {
    render(
      <TimeReports
        dailyReport={[{ workDate: '2026-12-31', entryCount: 1, totalSeconds: 0 }]}
        weeklyReport={[]}
        analytics={{
          summary: { totalEntries: 1, totalSeconds: 0 },
          byProject: [
            { projectId: 'p1', projectName: 'DevTrack', entryCount: 1, totalSeconds: 0 },
          ],
          byTask: [],
        }}
      />
    )

    expect(screen.getAllByText(/0%/).length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument()
  })

  it('renders loading, error, and empty states', () => {
    const { rerender } = render(<TimeReports loading={true} />)
    expect(screen.getByText('Loading reports...')).toBeInTheDocument()

    rerender(<TimeReports loading={false} error="Report fetch failed" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Report fetch failed')
    expect(
      screen.getByText('No completed time entries to report yet.')
    ).toBeInTheDocument()
  })

  it('preserves previous report data when refresh fails and ignores stale responses', async () => {
    let resolveFirstDaily
    const firstDailyPromise = new Promise((resolve) => {
      resolveFirstDaily = resolve
    })

    vi.spyOn(api, 'getDailyTimeReport')
      .mockReturnValueOnce(firstDailyPromise)
      .mockResolvedValueOnce({
        data: [{ workDate: '2026-12-31', entryCount: 1, totalSeconds: 3600 }],
      })
      .mockRejectedValueOnce(new Error('Refresh failed'))

    vi.spyOn(api, 'getWeeklyTimeReport').mockResolvedValue({ data: sampleWeekly })
    vi.spyOn(api, 'getTimeAnalytics').mockResolvedValue({ data: sampleAnalytics })

    render(
      <TimeTracker
        projects={[{ id: 'p1', name: 'DevTrack' }]}
        tasks={[]}
        timeEntries={[]}
        activeTimer={{
          id: 'e1',
          projectId: 'p1',
          status: 'Paused',
          durationSeconds: 60,
        }}
        onStopTimer={vi.fn().mockResolvedValue({})}
      />
    )

    // Trigger a second refresh via Stop before the first resolves
    fireEvent.click(screen.getByRole('button', { name: /Stop/i }))
    await waitFor(() => {
      expect(screen.getByText('2026-12-31')).toBeInTheDocument()
    })

    // Resolve the stale first request with different data; it must be ignored
    resolveFirstDaily({
      data: [{ workDate: '2020-01-01', entryCount: 1, totalSeconds: 60 }],
    })
    await waitFor(() => {
      expect(screen.queryByText('2020-01-01')).not.toBeInTheDocument()
    })

    // Trigger a third refresh that fails; previous data must remain visible
    fireEvent.click(screen.getByRole('button', { name: /Refresh Reports/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Refresh failed')
    expect(screen.getByText('2026-12-31')).toBeInTheDocument()
  })
})
