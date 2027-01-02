import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'

const mockApi = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  setUnauthorizedHandler: vi.fn(),
}))

const mockOfflineQueue = vi.hoisted(() => ({
  readOfflineQueue: vi.fn(() => []),
  replayOfflineQueue: vi.fn(),
  enqueueOfflineOperation: vi.fn(),
}))

vi.mock('./services/api', () => ({
  api: mockApi,
  setUnauthorizedHandler: mockApi.setUnauthorizedHandler,
}))

vi.mock('./utils/offlineQueue', () => ({
  readOfflineQueue: mockOfflineQueue.readOfflineQueue,
  replayOfflineQueue: mockOfflineQueue.replayOfflineQueue,
  enqueueOfflineOperation: mockOfflineQueue.enqueueOfflineOperation,
}))

vi.mock('./components/Navbar', () => ({
  default: ({ onLogout }) => (
    <div data-testid="navbar">
      <button type="button" onClick={onLogout}>
        Logout
      </button>
    </div>
  ),
}))
vi.mock('./components/Sidebar', () => ({
  default: ({ onNavigate }) => (
    <div data-testid="sidebar">
      <button type="button" onClick={() => onNavigate?.('Projects')}>
        Go Projects
      </button>
    </div>
  ),
}))
vi.mock('./components/ProjectDetailsModal', () => ({
  default: () => null,
}))
vi.mock('./pages/Dashboard', () => ({
  default: ({ projects = [] }) => (
    <div data-testid="dashboard-page">
      <span data-testid="project-names">
        {projects.map((p) => p.name).join(',')}
      </span>
    </div>
  ),
}))
vi.mock('./pages/Projects', () => ({
  default: ({ projects = [], onAddProject }) => (
    <div data-testid="projects-page">
      <span data-testid="projects-list">
        {projects.map((p) => p.name).join(',')}
      </span>
      <button
        type="button"
        onClick={() =>
          onAddProject?.({
            name: 'Offline Proj',
            category: 'Web',
            status: 'In Progress',
          })
        }
      >
        Add Project
      </button>
    </div>
  ),
}))
vi.mock('./pages/Tasks', () => ({
  default: () => <div data-testid="tasks-page">Tasks</div>,
}))
vi.mock('./pages/TimeTracker', () => ({
  default: () => <div data-testid="timetracker-page">TimeTracker</div>,
}))
vi.mock('./pages/Login', () => ({
  default: ({ onLogin }) => (
    <div data-testid="login-page">
      <button
        type="button"
        onClick={() => onLogin?.({ email: 'b@test.com', password: 'pw' })}
      >
        Login User B
      </button>
    </div>
  ),
}))
vi.mock('./pages/Register', () => ({
  default: () => <div data-testid="register-page">Register Page</div>,
}))

import App from './App'

function setAuthenticatedSession(user = { id: 'user-1', name: 'Test User' }) {
  sessionStorage.setItem('devtrack_token', 'valid-jwt')
  sessionStorage.setItem('devtrack_user', JSON.stringify(user))
}

describe('App offline queue integration', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
    vi.clearAllMocks()
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    })
    mockApi.get.mockResolvedValue({ data: [] })
    mockOfflineQueue.readOfflineQueue.mockReturnValue([])
    mockOfflineQueue.replayOfflineQueue.mockResolvedValue({
      status: 'completed',
      processed: 0,
      failed: 0,
      remaining: 0,
    })
    mockOfflineQueue.enqueueOfflineOperation.mockReturnValue({
      saved: true,
      item: { id: 'op-new' },
      queue: [{ id: 'op-new', status: 'pending' }],
    })
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    sessionStorage.clear()
    localStorage.clear()
  })

  it('renders Login when unauthenticated', () => {
    render(<App />)
    expect(screen.getByTestId('login-page')).toBeInTheDocument()
    expect(mockApi.get).not.toHaveBeenCalled()
  })

  it('renders app and fetches projects and tasks when authenticated', async () => {
    setAuthenticatedSession()
    render(<App />)

    expect(await screen.findByTestId('dashboard-page')).toBeInTheDocument()
    expect(mockApi.get).toHaveBeenCalledWith('/projects')
    expect(mockApi.get).toHaveBeenCalledWith('/tasks')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('displays offline banner on offline event and hides Sync Now while offline', async () => {
    setAuthenticatedSession()
    mockOfflineQueue.readOfflineQueue.mockReturnValue([
      { id: 'op-1', status: 'pending' },
      { id: 'op-2', status: 'failed' },
    ])

    render(<App />)
    await screen.findByTestId('dashboard-page')

    act(() => {
      window.dispatchEvent(new Event('offline'))
    })

    expect(
      screen.getByText(/You are offline\. Queued changes are saved locally/i)
    ).toBeInTheDocument()
    expect(
      screen.getByText(/1 pending operation • 1 failed operation/i)
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Sync Now/i })
    ).not.toBeInTheDocument()
  })

  it('prevents duplicate replay when online event fires while Sync Now is active', async () => {
    setAuthenticatedSession({ id: 'user-sync', name: 'Sync User' })
    mockOfflineQueue.readOfflineQueue
      .mockReturnValueOnce([{ id: 'op-1', status: 'pending' }])
      .mockReturnValueOnce([])
      .mockReturnValue([{ id: 'op-1', status: 'pending' }])

    let resolveReplay
    mockOfflineQueue.replayOfflineQueue.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveReplay = resolve
        })
    )

    render(<App />)
    await screen.findByTestId('dashboard-page')

    fireEvent.click(screen.getByRole('button', { name: /Sync Now/i }))
    expect(screen.getByRole('button', { name: /Syncing\.\.\./i })).toBeDisabled()

    // Trigger online event while first replay is still unresolved
    act(() => {
      window.dispatchEvent(new Event('online'))
    })

    expect(mockOfflineQueue.replayOfflineQueue).toHaveBeenCalledTimes(1)
    expect(mockOfflineQueue.replayOfflineQueue).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-sync',
        isAuthenticated: true,
      })
    )

    mockOfflineQueue.readOfflineQueue.mockReturnValue([])
    await act(async () => {
      resolveReplay({ status: 'completed', processed: 1, failed: 0, remaining: 0 })
    })

    await waitFor(() => {
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })
  })

  it('triggers queue synchronization on online event and cleans up listeners on unmount', async () => {
    setAuthenticatedSession({ id: 'user-events', name: 'Event User' })
    const removeSpy = vi.spyOn(window, 'removeEventListener')

    const { unmount } = render(<App />)
    await screen.findByTestId('dashboard-page')

    act(() => {
      window.dispatchEvent(new Event('offline'))
    })
    expect(screen.getByText(/You are offline/i)).toBeInTheDocument()

    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    await waitFor(() => {
      expect(mockOfflineQueue.replayOfflineQueue).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-events' })
      )
    })

    unmount()
    expect(removeSpy).toHaveBeenCalledWith('online', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('offline', expect.any(Function))
  })

  it('prevents User A stale async API result from overwriting User B state after account switch', async () => {
    let resolveUserAProjects
    mockApi.get.mockImplementation((url) => {
      if (url === '/projects' && !resolveUserAProjects) {
        return new Promise((resolve) => {
          resolveUserAProjects = resolve
        })
      }
      return Promise.resolve({ data: [] })
    })

    mockApi.login
      .mockResolvedValueOnce({
        data: {
          token: 'token-a',
          user: { id: 'user-a', name: 'User A' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          token: 'token-b',
          user: { id: 'user-b', name: 'User B' },
        },
      })

    render(<App />)
    // Login as User A
    fireEvent.click(screen.getByRole('button', { name: /Login User B/i }))
    expect(await screen.findByTestId('dashboard-page')).toBeInTheDocument()

    // Logout and login as User B while User A's /projects request is still pending
    fireEvent.click(screen.getByRole('button', { name: /Logout/i }))
    expect(screen.getByTestId('login-page')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Login User B/i }))
    expect(await screen.findByTestId('dashboard-page')).toBeInTheDocument()

    await act(async () => {
      resolveUserAProjects({ data: [{ id: 'stale-a', name: 'Stale User A Project' }] })
      await Promise.resolve()
    })

    expect(screen.getByTestId('project-names').textContent).not.toContain(
      'Stale User A Project'
    )
  })

  it('enqueues offline project creation on network error', async () => {
    setAuthenticatedSession({ id: 'user-crud', name: 'CRUD User' })
    const networkErr = new Error('Unable to reach the server.')
    networkErr.isNetworkError = true
    mockApi.post.mockRejectedValueOnce(networkErr)

    render(<App />)
    await screen.findByTestId('dashboard-page')

    fireEvent.click(screen.getByRole('button', { name: /Go Projects/i }))
    fireEvent.click(screen.getByRole('button', { name: /Add Project/i }))

    await waitFor(() => {
      expect(mockOfflineQueue.enqueueOfflineOperation).toHaveBeenCalledWith(
        'user-crud',
        expect.objectContaining({
          entity: 'project',
          action: 'create',
        })
      )
    })
    expect(screen.getByTestId('projects-list').textContent).toContain(
      'Offline Proj'
    )
  })

  it('clears Verifying session and preserves cached data if initial queue replay rejects', async () => {
    setAuthenticatedSession({ id: 'user-err', name: 'Err User' })
    localStorage.setItem(
      'devtrack_projects_user-err',
      JSON.stringify([{ id: 'cached-1', name: 'Cached Project' }])
    )
    mockOfflineQueue.readOfflineQueue.mockReturnValue([
      { id: 'op-1', status: 'pending' },
    ])
    mockOfflineQueue.replayOfflineQueue.mockRejectedValueOnce(
      new Error('Unexpected replay failure')
    )

    render(<App />)

    expect(await screen.findByTestId('dashboard-page')).toBeInTheDocument()
    expect(screen.queryByText(/Verifying session\.\.\./i)).not.toBeInTheDocument()
    expect(screen.getByTestId('project-names').textContent).toContain(
      'Cached Project'
    )
    expect(screen.getByText('Unexpected replay failure')).toBeInTheDocument()
  })

  it('passes X-Idempotency-Key for replayed project and task creates', async () => {
    setAuthenticatedSession({ id: 'user-idem', name: 'Idem User' })
    mockOfflineQueue.readOfflineQueue
      .mockReturnValueOnce([{ id: 'op-proj-1', status: 'pending' }])
      .mockReturnValueOnce([])
      .mockReturnValue([{ id: 'op-proj-1', status: 'pending' }])

    mockApi.post.mockResolvedValue({ data: { id: 'srv-1' } })
    mockOfflineQueue.replayOfflineQueue.mockImplementationOnce(
      async ({ executor }) => {
        await executor({
          id: 'op-proj-1',
          entity: 'project',
          action: 'create',
          payload: { name: 'P1' },
        })
        await executor({
          id: 'op-task-1',
          entity: 'task',
          action: 'create',
          payload: { title: 'T1', projectId: 'srv-1' },
        })
        return { status: 'completed', processed: 2, failed: 0, remaining: 0 }
      }
    )

    render(<App />)
    await screen.findByTestId('dashboard-page')

    fireEvent.click(screen.getByRole('button', { name: /Sync Now/i }))

    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalledWith(
        '/projects',
        { name: 'P1' },
        { headers: { 'X-Idempotency-Key': 'op-proj-1' } }
      )
      expect(mockApi.post).toHaveBeenCalledWith(
        '/tasks',
        { title: 'T1', projectId: 'srv-1' },
        { headers: { 'X-Idempotency-Key': 'op-task-1' } }
      )
    })
  })

  it('does not send X-Idempotency-Key for normal online project creation', async () => {
    setAuthenticatedSession({ id: 'user-online', name: 'Online User' })
    mockApi.post.mockResolvedValueOnce({
      data: { id: 'srv-online-1', name: 'Offline Proj' },
    })

    render(<App />)
    await screen.findByTestId('dashboard-page')

    fireEvent.click(screen.getByRole('button', { name: /Go Projects/i }))
    fireEvent.click(screen.getByRole('button', { name: /Add Project/i }))

    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalledTimes(1)
    })
    expect(mockApi.post.mock.calls[0]).toHaveLength(2)
    expect(mockApi.post).toHaveBeenCalledWith('/projects', {
      name: 'Offline Proj',
      category: 'Web',
      status: 'In Progress',
    })
  })
})
