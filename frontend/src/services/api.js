const getDefaultApiBaseUrl = () => {
  if (typeof window !== 'undefined' && window.location?.hostname === '127.0.0.1') {
    return 'http://127.0.0.1:5000/api'
  }
  return 'http://localhost:5000/api'
}

const API_BASE_URL =
  import.meta.env?.VITE_API_URL || getDefaultApiBaseUrl()

let unauthorizedHandler = null

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

async function request(endpoint, options = {}) {
  const { body, headers, skipAuth = false, ...rest } = options
  const token =
    !skipAuth && typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem('devtrack_token')
      : null

  const config = {
    ...rest,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token && !headers?.Authorization
        ? { Authorization: `Bearer ${token}` }
        : {}),
      ...headers,
    },
    ...(body !== undefined
      ? { body: typeof body === 'string' ? body : JSON.stringify(body) }
      : {}),
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, config)
  } catch {
    const networkError = new Error('Unable to reach the server.')
    networkError.isNetworkError = true
    throw networkError
  }

  const result = await response.json().catch(() => null)

  if (!response.ok || !result?.success) {
    if (response.status === 401 && !skipAuth && unauthorizedHandler) {
      unauthorizedHandler()
    }

    const fallbackMessage =
      response.status >= 500
        ? 'A server error occurred. Please try again later.'
        : response.status === 404
          ? 'The requested resource was not found.'
          : response.status === 409
            ? 'This action conflicts with existing data.'
            : `Request failed (${response.status}).`

    const apiError = new Error(result?.message || fallbackMessage)
    apiError.status = response.status
    throw apiError
  }

  return result
}

export const api = {
  get: (endpoint) => request(endpoint, { method: 'GET' }),
  post: (endpoint, body, options = {}) =>
    request(endpoint, { ...options, method: 'POST', body }),
  patch: (endpoint, body) => request(endpoint, { method: 'PATCH', body }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),
  register: (userData) =>
    request('/auth/register', { method: 'POST', body: userData, skipAuth: true }),
  login: (credentials) =>
    request('/auth/login', { method: 'POST', body: credentials, skipAuth: true }),
  getTimeEntries: (filters = {}) => {
    const params = new URLSearchParams()
    if (filters.projectId) params.set('projectId', filters.projectId)
    if (filters.taskId) params.set('taskId', filters.taskId)
    if (filters.startDate) params.set('startDate', filters.startDate)
    if (filters.endDate) params.set('endDate', filters.endDate)
    const query = params.toString()
    return request(`/time-entries${query ? `?${query}` : ''}`, {
      method: 'GET',
    })
  },
  getActiveTimer: () => request('/time-entries/active', { method: 'GET' }),
  startTimer: (data) =>
    request('/time-entries/start', { method: 'POST', body: data }),
  pauseTimer: (id) =>
    request(`/time-entries/${id}/pause`, { method: 'PATCH' }),
  resumeTimer: (id) =>
    request(`/time-entries/${id}/resume`, { method: 'PATCH' }),
  stopTimer: (id) =>
    request(`/time-entries/${id}/stop`, { method: 'PATCH' }),
  createManualTimeEntry: (data) =>
    request('/time-entries/manual', { method: 'POST', body: data }),
  getDailyTimeReport: () =>
    request('/time-entries/reports/daily', { method: 'GET' }),
  getWeeklyTimeReport: () =>
    request('/time-entries/reports/weekly', { method: 'GET' }),
  getTimeAnalytics: () =>
    request('/time-entries/reports/analytics', { method: 'GET' }),
  deleteTimeEntry: (id) =>
    request(`/time-entries/${id}`, { method: 'DELETE' }),
}
