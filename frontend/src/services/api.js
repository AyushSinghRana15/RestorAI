import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

/** A message worth showing to a person, whatever went wrong. */
export function errorText(err) {
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (!err?.response || [502, 504].includes(err.response.status) || (err.response.status === 500 && !err.response.data))
    return 'The RestorAI server is not responding. Check that it is running, then try again.'
  return 'Something went wrong. Please try again.'
}

const data = (promise) => promise.then((r) => r.data)

export function uploadPhoto(file) {
  const form = new FormData()
  form.append('file', file)
  return data(api.post('/jobs', form))
}
export const getJob = (id) => data(api.get(`/jobs/${id}`))
export const detectCracks = (id, sensitivity) => data(api.post(`/jobs/${id}/detect`, { sensitivity }))
export const saveMask = (id, blob) => data(api.put(`/jobs/${id}/mask`, blob, { headers: { 'Content-Type': 'image/png' } }))
export const startRestore = (id, options) => data(api.post(`/jobs/${id}/restore`, options))
export const deleteJob = (id) => data(api.delete(`/jobs/${id}`))
export const noteExport = (id) => api.post(`/jobs/${id}/exported`).catch(() => {})

export const adminGet = (token, path, params) =>
  data(api.get(`/admin/${path}`, { params, headers: { Authorization: `Bearer ${token}` } }))
export const adminSend = (token, method, path) =>
  data(api.request({ method, url: `/admin/${path}`, headers: { Authorization: `Bearer ${token}` } }))
