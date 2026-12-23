const API_BASE_URL = 'http://localhost:5000/api'

async function request(endpoint, options = {}) {
  const { body, headers, ...rest } = options

  const config = {
    ...rest,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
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
    throw new Error(result?.message || `HTTP error: ${response.status}`)
  }

  return result
}

export const api = {
  get: (endpoint) => request(endpoint, { method: 'GET' }),
  post: (endpoint, body) => request(endpoint, { method: 'POST', body }),
  patch: (endpoint, body) => request(endpoint, { method: 'PATCH', body }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),
}
