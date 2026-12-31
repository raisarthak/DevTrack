import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import TimerPanel from './TimerPanel'
import { calculateElapsedSeconds, formatDuration } from '../utils/time'

afterEach(() => {
  cleanup()
})

const sampleProjects = [
  { id: 'proj-1', name: 'DevTrack' },
  { id: 'proj-2', name: 'Portfolio' },
]

const sampleTasks = [
  { id: 'task-1', projectId: 'proj-1', title: 'Build Timer UI' },
  { id: 'task-2', projectId: 'proj-2', title: 'Update Resume' },
]

describe('TimerPanel utilities', () => {
  it('formats seconds as HH:MM:SS', () => {
    expect(formatDuration(0)).toBe('00:00:00')
    expect(formatDuration(65)).toBe('00:01:05')
    expect(formatDuration(3661)).toBe('01:01:01')
  })

  it('calculates elapsed seconds for a Running timer', () => {
    const now = Date.parse('2026-12-31T10:00:15.000Z')
    const runningTimer = {
      status: 'Running',
      durationSeconds: 120,
      lastResumedAt: '2026-12-31T10:00:00.000Z',
    }
    expect(calculateElapsedSeconds(runningTimer, now)).toBe(135)
  })

  it('returns durationSeconds for a Paused timer without adding elapsed time', () => {
    const now = Date.parse('2026-12-31T10:05:00.000Z')
    const pausedTimer = {
      status: 'Paused',
      durationSeconds: 245,
      lastResumedAt: null,
    }
    expect(calculateElapsedSeconds(pausedTimer, now)).toBe(245)
  })
})

describe('TimerPanel component', () => {
  it('filters tasks by selected project and resets task when project changes', () => {
    render(
      <TimerPanel
        projects={sampleProjects}
        tasks={sampleTasks}
        onStartTimer={vi.fn()}
      />
    )

    const projectSelect = screen.getByLabelText(/Project/i)
    const taskSelect = screen.getByLabelText(/Task/i)

    fireEvent.change(projectSelect, { target: { value: 'proj-1' } })
    expect(screen.getByRole('option', { name: 'Build Timer UI' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Update Resume' })).not.toBeInTheDocument()

    fireEvent.change(taskSelect, { target: { value: 'task-1' } })
    expect(taskSelect.value).toBe('task-1')

    fireEvent.change(projectSelect, { target: { value: 'proj-2' } })
    expect(taskSelect.value).toBe('')
    expect(screen.getByRole('option', { name: 'Update Resume' })).toBeInTheDocument()
  })

  it('prevents starting without selecting a project and shows inline error', async () => {
    const onStartTimer = vi.fn()
    render(
      <TimerPanel
        projects={sampleProjects}
        tasks={sampleTasks}
        onStartTimer={onStartTimer}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Start/i }))

    expect(
      await screen.findByText('Please select a project before starting the timer.')
    ).toBeInTheDocument()
    expect(onStartTimer).not.toHaveBeenCalled()
  })

  it('calls onStartTimer with selected project, task, and description', async () => {
    const onStartTimer = vi.fn().mockResolvedValue({ id: 'entry-1', status: 'Running' })
    render(
      <TimerPanel
        projects={sampleProjects}
        tasks={sampleTasks}
        onStartTimer={onStartTimer}
      />
    )

    fireEvent.change(screen.getByLabelText(/Project/i), { target: { value: 'proj-1' } })
    fireEvent.change(screen.getByLabelText(/Task/i), { target: { value: 'task-1' } })
    fireEvent.change(screen.getByLabelText(/Description/i), {
      target: { value: '  Implementing timer  ' },
    })

    fireEvent.click(screen.getByRole('button', { name: /Start/i }))

    await waitFor(() => {
      expect(onStartTimer).toHaveBeenCalledWith({
        projectId: 'proj-1',
        taskId: 'task-1',
        description: 'Implementing timer',
      })
    })
  })

  it('displays inline error when onStartTimer rejects', async () => {
    const onStartTimer = vi.fn().mockRejectedValue(new Error('Active timer already exists'))
    render(
      <TimerPanel
        projects={sampleProjects}
        tasks={sampleTasks}
        onStartTimer={onStartTimer}
      />
    )

    fireEvent.change(screen.getByLabelText(/Project/i), { target: { value: 'proj-1' } })
    fireEvent.click(screen.getByRole('button', { name: /Start/i }))

    expect(await screen.findByText('Active timer already exists')).toBeInTheDocument()
  })

  it('renders active Running timer controls and handles Pause and Stop', async () => {
    const onPauseTimer = vi.fn().mockResolvedValue({})
    const onStopTimer = vi.fn().mockResolvedValue({})

    render(
      <TimerPanel
        projects={sampleProjects}
        tasks={sampleTasks}
        activeTimer={{
          id: 'entry-1',
          projectId: 'proj-1',
          taskId: 'task-1',
          description: 'Working on UI',
          status: 'Running',
          durationSeconds: 60,
          lastResumedAt: new Date().toISOString(),
        }}
        onPauseTimer={onPauseTimer}
        onStopTimer={onStopTimer}
      />
    )

    expect(screen.getByText('DevTrack')).toBeInTheDocument()
    expect(screen.getByText('Task: Build Timer UI')).toBeInTheDocument()
    expect(screen.getByText('Working on UI')).toBeInTheDocument()
    expect(screen.getByText('Running')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Pause/i }))
    await waitFor(() => expect(onPauseTimer).toHaveBeenCalledWith('entry-1'))

    fireEvent.click(screen.getByRole('button', { name: /Stop/i }))
    await waitFor(() => expect(onStopTimer).toHaveBeenCalledWith('entry-1'))
  })

  it('renders Resume button when timer is Paused', async () => {
    const onResumeTimer = vi.fn().mockResolvedValue({})

    render(
      <TimerPanel
        projects={sampleProjects}
        tasks={sampleTasks}
        activeTimer={{
          id: 'entry-1',
          projectId: 'proj-1',
          status: 'Paused',
          durationSeconds: 125,
          lastResumedAt: null,
        }}
        onResumeTimer={onResumeTimer}
      />
    )

    expect(screen.getByTestId('timer-display')).toHaveTextContent('00:02:05')
    fireEvent.click(screen.getByRole('button', { name: /Resume/i }))
    await waitFor(() => expect(onResumeTimer).toHaveBeenCalledWith('entry-1'))
  })
})
