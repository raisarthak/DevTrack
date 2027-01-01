import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  enqueueOfflineOperation,
  getOfflineQueueKey,
  getTempIdMapKey,
  readOfflineQueue,
  readTempIdMap,
  replayOfflineQueue,
  retryFailedOperation,
  saveOfflineQueue,
} from './offlineQueue'

describe('offlineQueue', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('isolates User A and User B queues and temp ID maps', () => {
    enqueueOfflineOperation('user-a', {
      entity: 'project',
      action: 'create',
      payload: { name: 'A' },
    })
    enqueueOfflineOperation('user-b', {
      entity: 'task',
      action: 'create',
      payload: { title: 'B' },
    })

    expect(getOfflineQueueKey('user-a')).toBe('devtrack_offline_queue_user-a')
    expect(getTempIdMapKey('user-a')).toBe('devtrack_temp_id_map_user-a')
    expect(readOfflineQueue('user-a')).toHaveLength(1)
    expect(readOfflineQueue('user-b')).toHaveLength(1)
    expect(readTempIdMap('user-b')).toEqual({})
  })

  it('processes operations in FIFO order and removes succeeded items', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-1',
      entity: 'project',
      action: 'create',
      payload: { name: 'First' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-2',
      entity: 'task',
      action: 'create',
      payload: { title: 'Second' },
    })

    const executed = []
    const result = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: async (op) => {
        executed.push(op.id)
        return { data: { id: 'srv-1' } }
      },
    })

    expect(executed).toEqual(['op-1', 'op-2'])
    expect(result).toEqual({
      status: 'completed',
      processed: 2,
      failed: 0,
      remaining: 0,
    })
    expect(readOfflineQueue('user-a')).toEqual([])
  })

  it('stops replay on network error and preserves pending items', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-1',
      entity: 'project',
      action: 'create',
      payload: { name: 'First' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-2',
      entity: 'project',
      action: 'update',
      targetId: 'p-1',
      payload: { name: 'Second' },
    })

    const networkErr = new Error('Offline')
    networkErr.isNetworkError = true

    const result = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: vi.fn().mockRejectedValueOnce(networkErr),
    })

    expect(result.status).toBe('network_error')
    expect(readOfflineQueue('user-a')).toHaveLength(2)
  })

  it('stops replay on 401/403 without deleting queued operations', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-1',
      entity: 'project',
      action: 'create',
      payload: { name: 'First' },
    })

    const authErr = new Error('Unauthorized')
    authErr.status = 401

    const result = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: vi.fn().mockRejectedValueOnce(authErr),
    })

    expect(result.status).toBe('auth_error')
    expect(readOfflineQueue('user-a')).toHaveLength(1)
  })

  it('preserves 404/409 failures and supports retryFailedOperation recovery', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-1',
      entity: 'project',
      action: 'delete',
      targetId: 'p-conflict',
      payload: { reason: 'cleanup' },
    })

    const conflictErr = new Error('Project has tasks')
    conflictErr.status = 409

    const executor = vi
      .fn()
      .mockRejectedValueOnce(conflictErr)
      .mockResolvedValueOnce({ data: {} })

    const first = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor,
    })
    expect(first.failed).toBe(1)
    expect(readOfflineQueue('user-a')[0].status).toBe('failed')

    // Skips failed item until explicitly retried
    const skipped = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor,
    })
    expect(skipped.processed).toBe(0)
    expect(executor).toHaveBeenCalledTimes(1)

    // Recover failed operation
    const retryRes = retryFailedOperation('user-a', 'op-1')
    expect(retryRes.saved).toBe(true)
    expect(retryRes.found).toBe(true)
    expect(retryRes.queue[0].status).toBe('pending')
    expect(retryRes.queue[0].error).toBeUndefined()
    expect(retryRes.queue[0].payload).toEqual({ reason: 'cleanup' })

    const second = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor,
    })
    expect(second.processed).toBe(1)
    expect(readOfflineQueue('user-a')).toEqual([])
  })

  it('persists temp-ID mapping across simulated reload and resolves task + project update/delete', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-1',
      entity: 'project',
      action: 'create',
      tempId: 'temp-proj-1',
      payload: { name: 'Offline Project' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-2',
      entity: 'task',
      action: 'create',
      payload: { title: 'Offline Task', projectId: 'temp-proj-1' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-3',
      entity: 'project',
      action: 'update',
      targetId: 'temp-proj-1',
      payload: { name: 'Renamed' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-4',
      entity: 'project',
      action: 'delete',
      targetId: 'temp-proj-1',
    })

    const networkErr = new Error('Lost connection mid-replay')
    networkErr.isNetworkError = true

    // First replay: project create succeeds, task create hits network error
    const first = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: vi
        .fn()
        .mockResolvedValueOnce({ data: { id: 'real-proj-uuid' } })
        .mockRejectedValueOnce(networkErr),
    })

    expect(first.status).toBe('network_error')
    expect(readTempIdMap('user-a')).toEqual({ 'temp-proj-1': 'real-proj-uuid' })

    // Second replay (simulating reload): remaining 3 operations resolve temp-proj-1
    const secondCalls = []
    const second = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: async (op) => {
        secondCalls.push(op)
        return { data: { id: 'ok' } }
      },
    })

    expect(second.status).toBe('completed')
    expect(secondCalls[0].payload.projectId).toBe('real-proj-uuid')
    expect(secondCalls[1].targetId).toBe('real-proj-uuid')
    expect(secondCalls[2].targetId).toBe('real-proj-uuid')
  })

  it('stops replay with storage_error if temp-ID mapping persistence fails', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-1',
      entity: 'project',
      action: 'create',
      tempId: 'temp-proj-1',
      payload: { name: 'Offline Project' },
    })

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })

    const result = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: vi.fn().mockResolvedValueOnce({ data: { id: 'real-1' } }),
    })

    expect(result.status).toBe('storage_error')
    expect(result.processed).toBe(0)
    expect(readOfflineQueue('user-a')).toHaveLength(1)
  })

  it('stops replay with storage_error if queue removal or failure-status persistence fails', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-1',
      entity: 'project',
      action: 'create',
      payload: { name: 'First' },
    })

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })

    const removalFail = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: vi.fn().mockResolvedValueOnce({ data: { id: 'srv-1' } }),
    })
    expect(removalFail.status).toBe('storage_error')
    expect(removalFail.processed).toBe(0)

    const conflictErr = new Error('Conflict')
    conflictErr.status = 409
    const failureSaveFail = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: vi.fn().mockRejectedValueOnce(conflictErr),
    })
    expect(failureSaveFail.status).toBe('storage_error')
    expect(failureSaveFail.failed).toBe(0)
  })

  it('prevents concurrent duplicate replay for the same user but allows independent users', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-a',
      entity: 'project',
      action: 'create',
      payload: { name: 'A' },
    })
    enqueueOfflineOperation('user-b', {
      id: 'op-b',
      entity: 'project',
      action: 'create',
      payload: { name: 'B' },
    })

    let resolveA
    const slowA = () =>
      new Promise((resolve) => {
        resolveA = resolve
      })

    const promiseA = replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: slowA,
    })

    const lockedA = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: slowA,
    })
    expect(lockedA.status).toBe('locked')

    const resultB = await replayOfflineQueue({
      userId: 'user-b',
      isAuthenticated: true,
      executor: async () => ({ data: { id: 'srv-b' } }),
    })
    expect(resultB.status).toBe('completed')

    resolveA({ data: { id: 'srv-a' } })
    const resultA = await promiseA
    expect(resultA.status).toBe('completed')
  })

  it('handles invalid JSON and storage write failures safely', () => {
    localStorage.setItem('devtrack_offline_queue_user-a', '{bad json')
    localStorage.setItem('devtrack_temp_id_map_user-a', '{bad json')
    expect(readOfflineQueue('user-a')).toEqual([])
    expect(readTempIdMap('user-a')).toEqual({})

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })

    const res = enqueueOfflineOperation('user-a', {
      entity: 'project',
      action: 'create',
      payload: { name: 'Fail' },
    })
    expect(res.saved).toBe(false)
    expect(saveOfflineQueue('user-a', [])).toBe(false)
  })

  it('skips dependent task create when project create fails with 409, while replaying unrelated ops', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-proj',
      entity: 'project',
      action: 'create',
      tempId: 'temp-proj-1',
      payload: { name: 'Blocked Project' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-task-dep',
      entity: 'task',
      action: 'create',
      payload: { title: 'Dependent Task', projectId: 'temp-proj-1' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-task-indep',
      entity: 'task',
      action: 'create',
      payload: { title: 'Unrelated Task', projectId: 'existing-proj-1' },
    })

    const conflictErr = new Error('Conflict')
    conflictErr.status = 409

    const executedIds = []
    const result = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: async (op) => {
        executedIds.push(op.id)
        if (op.id === 'op-proj') throw conflictErr
        return { data: { id: 'srv-task' } }
      },
    })

    expect(executedIds).toEqual(['op-proj', 'op-task-indep'])
    expect(result.processed).toBe(1)
    expect(result.failed).toBe(1)

    const remaining = readOfflineQueue('user-a')
    expect(remaining).toHaveLength(2)
    expect(remaining.find((q) => q.id === 'op-task-dep').status).toBe('pending')
  })

  it('skips dependent project update/delete when project create fails with 404 and replays after recovery', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-proj',
      entity: 'project',
      action: 'create',
      tempId: 'temp-proj-2',
      payload: { name: 'Temp Project' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-proj-upd',
      entity: 'project',
      action: 'update',
      targetId: 'temp-proj-2',
      payload: { name: 'Updated' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-proj-del',
      entity: 'project',
      action: 'delete',
      targetId: 'temp-proj-2',
    })

    const notFoundErr = new Error('Not found')
    notFoundErr.status = 404

    const firstCalls = []
    await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: async (op) => {
        firstCalls.push(op.id)
        if (op.id === 'op-proj') throw notFoundErr
        return { data: {} }
      },
    })

    expect(firstCalls).toEqual(['op-proj'])
    expect(readOfflineQueue('user-a')).toHaveLength(3)

    // Recover failed project create and replay again
    retryFailedOperation('user-a', 'op-proj')
    const secondCalls = []
    const secondResult = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: async (op) => {
        secondCalls.push({ id: op.id, targetId: op.targetId })
        if (op.id === 'op-proj') return { data: { id: 'real-proj-2' } }
        return { data: {} }
      },
    })

    expect(secondResult.status).toBe('completed')
    expect(secondCalls).toEqual([
      { id: 'op-proj', targetId: null },
      { id: 'op-proj-upd', targetId: 'real-proj-2' },
      { id: 'op-proj-del', targetId: 'real-proj-2' },
    ])
    expect(readOfflineQueue('user-a')).toEqual([])
  })

  it('returns invalid_response and preserves queue when project create returns no real ID', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-proj',
      entity: 'project',
      action: 'create',
      tempId: 'temp-proj-3',
      payload: { name: 'Missing ID Project' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-task',
      entity: 'task',
      action: 'create',
      payload: { title: 'Dependent Task', projectId: 'temp-proj-3' },
    })

    const executor = vi.fn().mockResolvedValueOnce({ data: {} })
    const result = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor,
    })

    expect(result.status).toBe('invalid_response')
    expect(result.processed).toBe(0)
    expect(executor).toHaveBeenCalledTimes(1)
    expect(readOfflineQueue('user-a')).toHaveLength(2)
    expect(readTempIdMap('user-a')).toEqual({})
  })

  it('recovers task dependency after retrying a failed 409 project create', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-proj',
      entity: 'project',
      action: 'create',
      tempId: 'temp-proj-4',
      payload: { name: 'Retry Project' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-task',
      entity: 'task',
      action: 'create',
      payload: { title: 'Retry Task', projectId: 'temp-proj-4' },
    })

    const conflictErr = new Error('Conflict')
    conflictErr.status = 409

    const firstExecutor = vi.fn().mockRejectedValueOnce(conflictErr)
    await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: firstExecutor,
    })

    expect(firstExecutor).toHaveBeenCalledTimes(1)
    expect(readOfflineQueue('user-a').find((q) => q.id === 'op-task').status).toBe('pending')

    retryFailedOperation('user-a', 'op-proj')

    const secondCalls = []
    const secondResult = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: async (op) => {
        secondCalls.push(op)
        if (op.id === 'op-proj') return { data: { id: 'real-uuid-4' } }
        return { data: { id: 'real-task-4' } }
      },
    })

    expect(secondResult.status).toBe('completed')
    expect(secondCalls[1].payload.projectId).toBe('real-uuid-4')
    expect(readOfflineQueue('user-a')).toEqual([])
  })

  it('persists temp task ID mapping and resolves task update and delete', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-t-create',
      entity: 'task',
      action: 'create',
      tempId: 'temp-task-1',
      payload: { title: 'Offline Task', projectId: 'proj-1' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-t-update',
      entity: 'task',
      action: 'update',
      targetId: 'temp-task-1',
      payload: { title: 'Updated Offline Task', projectId: 'proj-2' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-t-delete',
      entity: 'task',
      action: 'delete',
      targetId: 'temp-task-1',
    })

    const calls = []
    const result = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: async (op) => {
        calls.push(op)
        if (op.id === 'op-t-create') return { data: { id: 'real-task-1' } }
        return { data: {} }
      },
    })

    expect(result.status).toBe('completed')
    expect(calls[1].targetId).toBe('real-task-1')
    expect(calls[1].payload.projectId).toBe('proj-2')
    expect(calls[2].targetId).toBe('real-task-1')
    expect(readTempIdMap('user-a')).toEqual({ 'temp-task-1': 'real-task-1' })
    expect(readOfflineQueue('user-a')).toEqual([])
  })

  it('keeps task update/delete pending when task create fails and recovers after retry', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-t-create',
      entity: 'task',
      action: 'create',
      tempId: 'temp-task-2',
      payload: { title: 'Failing Task', projectId: 'proj-1' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-t-update',
      entity: 'task',
      action: 'update',
      targetId: 'temp-task-2',
      payload: { title: 'Edited' },
    })
    enqueueOfflineOperation('user-a', {
      id: 'op-t-delete',
      entity: 'task',
      action: 'delete',
      targetId: 'temp-task-2',
    })

    const badReq = new Error('Validation failed')
    badReq.status = 400

    const firstExecutor = vi.fn().mockRejectedValueOnce(badReq)
    await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: firstExecutor,
    })

    expect(firstExecutor).toHaveBeenCalledTimes(1)
    expect(readOfflineQueue('user-a')).toHaveLength(3)

    retryFailedOperation('user-a', 'op-t-create')
    const secondCalls = []
    const secondResult = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: async (op) => {
        secondCalls.push(op.targetId)
        if (op.id === 'op-t-create') return { data: { id: 'real-task-2' } }
        return { data: {} }
      },
    })

    expect(secondResult.status).toBe('completed')
    expect(secondCalls).toEqual([null, 'real-task-2', 'real-task-2'])
    expect(readOfflineQueue('user-a')).toEqual([])
  })

  it('returns invalid_response and storage_error safely for task create mapping', async () => {
    enqueueOfflineOperation('user-a', {
      id: 'op-t-create',
      entity: 'task',
      action: 'create',
      tempId: 'temp-task-3',
      payload: { title: 'Task', projectId: 'proj-1' },
    })

    const invalidRes = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: vi.fn().mockResolvedValueOnce({ data: {} }),
    })
    expect(invalidRes.status).toBe('invalid_response')
    expect(readOfflineQueue('user-a')).toHaveLength(1)

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    const storageRes = await replayOfflineQueue({
      userId: 'user-a',
      isAuthenticated: true,
      executor: vi.fn().mockResolvedValueOnce({ data: { id: 'real-task-3' } }),
    })
    expect(storageRes.status).toBe('storage_error')
    expect(readOfflineQueue('user-a')).toHaveLength(1)
  })
})
