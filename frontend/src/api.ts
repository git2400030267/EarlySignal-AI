import axios, { AxiosError } from 'axios'
import type {
  AlertGenerationResult,
  AlertRecord,
  AlertReviewResult,
  CaseStatus,
  IntegrationStatus,
  StaffIdentity,
  Student,
  StudentDetail,
  SupportCase,
  SupportCaseDetail,
} from './types'
import * as demo from './demoStore'

export const isDemoMode = import.meta.env.VITE_DEMO_MODE !== 'false'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 10000,
})

export function setApiBaseUrl(baseUrl: string) {
  api.defaults.baseURL = baseUrl
}

export const staffConfig = (token: string) => ({ headers: { 'X-Staff-Token': token } })

export const verifyStaff = async (token: string) => isDemoMode
  ? demo.verifyDemoStaff(token)
  : (await api.get<StaffIdentity>('/staff/me', staffConfig(token))).data

export const getStudents = async () => isDemoMode ? demo.getDemoStudents() : (await api.get<Student[]>('/students')).data

export const getStudent = async (id: number) => isDemoMode
  ? demo.getDemoStudent(id)
  : (await api.get<StudentDetail>(`/students/${id}/engagement`)).data

export const getAlerts = async (token: string) => isDemoMode
  ? demo.getDemoAlerts(token)
  : (await api.get<AlertRecord[]>('/alerts', staffConfig(token))).data

export const getAlert = async (token: string, id: string) => isDemoMode
  ? demo.getDemoAlert(token, id)
  : (await api.get<AlertRecord>(`/alerts/${id}`, staffConfig(token))).data

export const generateAlerts = async (token: string) => isDemoMode
  ? demo.generateDemoAlerts(token)
  : (await api.post<AlertGenerationResult>('/alerts/generate', {}, staffConfig(token))).data

export const reviewAlert = async (
  token: string,
  id: string,
  decision: 'approve' | 'dismiss',
  note: string,
) => isDemoMode
  ? demo.reviewDemoAlert(token, id, decision, note)
  : (
    await api.post<AlertReviewResult>(
      `/alerts/${id}/${decision}`,
      { note },
      staffConfig(token),
    )
  ).data

export const getCases = async (token: string) => isDemoMode
  ? demo.getDemoCases(token)
  : (await api.get<SupportCase[]>('/cases', staffConfig(token))).data

export const getCase = async (token: string, ref: string) => isDemoMode
  ? demo.getDemoCase(token, ref)
  : (await api.get<SupportCaseDetail>(`/cases/${ref}`, staffConfig(token))).data

export const updateCase = async (
  token: string,
  ref: string,
  status: CaseStatus,
  note: string,
  outcome?: string,
) => isDemoMode
  ? demo.updateDemoCase(token, ref, status, note, outcome)
  : (
    await api.patch<SupportCaseDetail>(
      `/cases/${ref}`,
      { status, note, outcome: outcome || null },
      staffConfig(token),
    )
  ).data

export const getIntegrationStatus = async () => isDemoMode
  ? demo.getDemoIntegrationStatus()
  : (await api.get<IntegrationStatus>('/integration/case-management')).data

export function describeApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ detail?: string }>
    if (axiosError.response?.data?.detail) return axiosError.response.data.detail
    if (axiosError.code === 'ECONNABORTED') return 'The server took too long to respond. Try again.'
    if (!axiosError.response) return 'Cannot connect to the API. Check that the backend is running.'
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

export function isUnauthorized(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 401
}
