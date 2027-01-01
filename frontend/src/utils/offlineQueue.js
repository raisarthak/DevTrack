import {
  getUserStorageKey,
  loadUserStorage,
  saveUserStorage,
} from './storage'

const OFFLINE_QUEUE_BASE_KEY = 'devtrack_offline_queue'
const TEMP_ID_MAP_BASE_KEY = 'devtrack_temp_id_map'
const activeReplayUsers = new Set()

export function getOfflineQueueKey(userId) {
  return getUserStorageKey(OFFLINE_QUEUE_BASE_KEY, userId)
}

export function getTempIdMapKey(userId) {
  return getUserStorageKey(TEMP_ID_MAP_BASE_KEY, userId)
}

export function readOfflineQueue(userId) {
  return loadUserStorage(OFFLINE_QUEUE_BASE_KEY, userId, [])
}

export function saveOfflineQueue(userId, queue) {
  if (!Array.isArray(queue)) return false
  return saveUserStorage(OFFLINE_QUEUE_BASE_KEY, userId, queue)
}

export function readTempIdMap(userId) {
  const key = getTempIdMapKey(userId)
  if (!key) return {}

  try {
    const saved = localStorage.getItem(key)
    if (!saved) return {}
    const parsed = JSON.parse(saved)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {}
  } catch {
    return {}
  }
}

export function saveTempIdMap(userId, mapObj) {
  const key = getTempIdMapKey(userId)
  if (!key || !mapObj || typeof mapObj !== 'object') return false

  try {
    localStorage.setItem(key, JSON.stringify(mapObj))
    return true
  } catch {
    return false
  }
}

export function enqueueOfflineOperation(userId, operation) {
  if (!userId || !operation?.entity || !operation?.action) {
    return { saved: false, item: null, queue: readOfflineQueue(userId) }
  }

  const currentQueue = readOfflineQueue(userId)
  const item = {
    id:
      operation.id ||
      `op_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    entity: operation.entity,
    action: operation.action,
    targetId: operation.targetId ?? null,
    tempId: operation.tempId ?? null,
    payload: operation.payload ? { ...operation.payload } : null,
    createdAt: operation.createdAt || new Date().toISOString(),
    status: operation.status || 'pending',
  }

  const nextQueue = [...currentQueue, item]
  const saved = saveOfflineQueue(userId, nextQueue)
  return {
    saved,
    item: saved ? item : null,
    queue: saved ? nextQueue : currentQueue,
  }
}

export function removeOfflineOperation(userId, operationId) {
  const currentQueue = readOfflineQueue(userId)
  const nextQueue = currentQueue.filter((item) => item.id !== operationId)
  const saved = saveOfflineQueue(userId, nextQueue)
  return { saved, queue: saved ? nextQueue : currentQueue }
}

export function retryFailedOperation(userId, operationId) {
  if (!userId || !operationId) {
    return { saved: false, found: false, queue: readOfflineQueue(userId) }
  }

  const currentQueue = readOfflineQueue(userId)
  const target = currentQueue.find((item) => item.id === operationId)
  if (!target || target.status !== 'failed') {
    return { saved: false, found: false, queue: currentQueue }
  }

  const nextQueue = currentQueue.map((item) => {
    if (item.id !== operationId) return item
    const { error: _err, failedAt: _failedAt, ...rest } = item
    return { ...rest, status: 'pending' }
  })

  const saved = saveOfflineQueue(userId, nextQueue)
  return {
    saved,
    found: true,
    queue: saved ? nextQueue : currentQueue,
  }
}

function resolveMappedId(id, tempIdMap) {
  if (!id) return id
  return tempIdMap[String(id)] || id
}

function buildResolvedOperation(item, tempIdMap) {
  const resolvedPayload = item.payload ? { ...item.payload } : null
  if (resolvedPayload?.projectId) {
    resolvedPayload.projectId = resolveMappedId(
      resolvedPayload.projectId,
      tempIdMap
    )
  }

  return {
    ...item,
    targetId: resolveMappedId(item.targetId, tempIdMap),
    payload: resolvedPayload,
  }
}

function isUnresolvedTempId(id, entity, tempIdMap, queue) {
  if (!id) return false
  const key = String(id)
  if (tempIdMap[key]) return false
  if (key.startsWith('temp-')) return true
  return queue.some(
    (q) =>
      q.entity === entity &&
      q.action === 'create' &&
      q.tempId &&
      String(q.tempId) === key
  )
}

function hasUnresolvedTempDependency(item, tempIdMap, queue) {
  if (item.entity === 'task' && item.payload?.projectId) {
    if (isUnresolvedTempId(item.payload.projectId, 'project', tempIdMap, queue)) {
      return true
    }
  }
  if (
    item.entity === 'task' &&
    (item.action === 'update' || item.action === 'delete') &&
    item.targetId
  ) {
    return isUnresolvedTempId(item.targetId, 'task', tempIdMap, queue)
  }
  if (
    item.entity === 'project' &&
    (item.action === 'update' || item.action === 'delete') &&
    item.targetId
  ) {
    return isUnresolvedTempId(item.targetId, 'project', tempIdMap, queue)
  }
  return false
}

export async function replayOfflineQueue({
  userId,
  isAuthenticated,
  executor,
}) {
  if (!userId || !isAuthenticated || typeof executor !== 'function') {
    return {
      status: 'skipped',
      processed: 0,
      failed: 0,
      remaining: readOfflineQueue(userId).length,
    }
  }

  if (activeReplayUsers.has(userId)) {
    return {
      status: 'locked',
      processed: 0,
      failed: 0,
      remaining: readOfflineQueue(userId).length,
    }
  }

  activeReplayUsers.add(userId)
  const tempIdMap = { ...readTempIdMap(userId) }
  let processed = 0
  let failed = 0

  try {
    let queue = readOfflineQueue(userId)
    const pendingItems = queue.filter((item) => item.status !== 'failed')

    for (const item of pendingItems) {
      if (hasUnresolvedTempDependency(item, tempIdMap, queue)) {
        continue
      }

      const resolvedItem = buildResolvedOperation(item, tempIdMap)

      try {
        const result = await executor(resolvedItem)
        if (
          (item.entity === 'project' || item.entity === 'task') &&
          item.action === 'create' &&
          item.tempId
        ) {
          const realId = result?.data?.id || result?.id
          if (!realId) {
            return {
              status: 'invalid_response',
              processed,
              failed,
              remaining: queue.length,
            }
          }
          tempIdMap[String(item.tempId)] = realId
          const mapSaved = saveTempIdMap(userId, tempIdMap)
          if (!mapSaved) {
            return {
              status: 'storage_error',
              processed,
              failed,
              remaining: queue.length,
            }
          }
        }

        const nextQueue = queue.filter((q) => q.id !== item.id)
        const queueSaved = saveOfflineQueue(userId, nextQueue)
        if (!queueSaved) {
          return {
            status: 'storage_error',
            processed,
            failed,
            remaining: queue.length,
          }
        }

        queue = nextQueue
        processed += 1
      } catch (err) {
        if (err?.isNetworkError) {
          return {
            status: 'network_error',
            processed,
            failed,
            remaining: queue.length,
          }
        }

        if (err?.status === 401 || err?.status === 403) {
          return {
            status: 'auth_error',
            processed,
            failed,
            remaining: queue.length,
          }
        }

        const nextQueue = queue.map((q) =>
          q.id === item.id
            ? {
                ...q,
                status: 'failed',
                error: err?.message || `Request failed (${err?.status || 'error'})`,
                failedAt: new Date().toISOString(),
              }
            : q
        )
        const failureSaved = saveOfflineQueue(userId, nextQueue)
        if (!failureSaved) {
          return {
            status: 'storage_error',
            processed,
            failed,
            remaining: queue.length,
          }
        }

        queue = nextQueue
        failed += 1
      }
    }

    return {
      status: 'completed',
      processed,
      failed,
      remaining: queue.length,
    }
  } finally {
    activeReplayUsers.delete(userId)
  }
}
