import { beforeEach, describe, expect, it } from 'vitest'
import {
  getUserStorageKey,
  loadUserStorage,
  saveUserStorage,
} from './storage'

describe('user-scoped localStorage helpers', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('builds user-scoped keys and returns null when userId is missing', () => {
    expect(getUserStorageKey('devtrack_projects', 'user-a')).toBe(
      'devtrack_projects_user-a'
    )
    expect(getUserStorageKey('devtrack_tasks', 'user-b')).toBe(
      'devtrack_tasks_user-b'
    )
    expect(getUserStorageKey('devtrack_projects', null)).toBeNull()
    expect(getUserStorageKey('devtrack_projects', undefined)).toBeNull()
  })

  it('isolates User A and User B caches', () => {
    const userAProjects = [{ id: 'p-a', name: 'Project A' }]
    const userBProjects = [{ id: 'p-b', name: 'Project B' }]

    saveUserStorage('devtrack_projects', 'user-a', userAProjects)
    saveUserStorage('devtrack_projects', 'user-b', userBProjects)

    expect(loadUserStorage('devtrack_projects', 'user-a', [])).toEqual(
      userAProjects
    )
    expect(loadUserStorage('devtrack_projects', 'user-b', [])).toEqual(
      userBProjects
    )
  })

  it('does not write to localStorage when logged out', () => {
    const wrote = saveUserStorage('devtrack_projects', null, [
      { id: 'p-1', name: 'Should Not Save' },
    ])

    expect(wrote).toBe(false)
    expect(localStorage.length).toBe(0)
  })

  it('ignores legacy global keys and returns fallback when user has no scoped cache', () => {
    localStorage.setItem(
      'devtrack_projects',
      JSON.stringify([{ id: 'legacy', name: 'Legacy Project' }])
    )

    expect(loadUserStorage('devtrack_projects', 'user-a', [])).toEqual([])
    expect(loadUserStorage('devtrack_projects', null, ['fallback'])).toEqual([
      'fallback',
    ])
  })

  it('preserves user-scoped cache for offline fallback across login transitions', () => {
    const userATasks = [{ id: 't-a', title: 'Task A' }]
    saveUserStorage('devtrack_tasks', 'user-a', userATasks)

    // Simulate switching to User B (User B has no cache yet)
    expect(loadUserStorage('devtrack_tasks', 'user-b', [])).toEqual([])

    // Simulate User A logging back in offline
    expect(loadUserStorage('devtrack_tasks', 'user-a', [])).toEqual(userATasks)
  })
})
