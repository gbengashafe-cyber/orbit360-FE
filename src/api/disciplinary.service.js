import { apiClient, makeQueryParams } from './apiClient';
import { ApiRoutes } from './apiRoutes';

const unwrap = (response) => response?.data ?? response;

export const disciplinaryService = {
  approvalQueue: async (signal) => unwrap(await apiClient.get(`${ApiRoutes.disciplinary.cases}/approval-queue`, { signal })),
  configuration: async (signal) =>
    unwrap(await apiClient.get(`${ApiRoutes.disciplinary.cases}/configuration`, { signal })),
  configurationOptions: async (signal) =>
    unwrap(await apiClient.get(`${ApiRoutes.disciplinary.cases}/configuration/options`, { signal })),
  saveConfiguration: async (payload) =>
    unwrap(await apiClient.put(`${ApiRoutes.disciplinary.cases}/configuration`, payload)),
  scheduleHearing: async (id, payload) => unwrap(await apiClient.post(`${ApiRoutes.disciplinary.detail(id)}/hearings`, payload)),
  updateHearing: async (id, hearingId, payload) =>
    unwrap(await apiClient.patch(`${ApiRoutes.disciplinary.detail(id)}/hearings/${hearingId}`, payload)),
  saveInvestigation: async (id, payload) =>
    unwrap(await apiClient.post(`${ApiRoutes.disciplinary.detail(id)}/investigations`, payload)),
  saveDecisions: async (id, payload) =>
    unwrap(await apiClient.put(`${ApiRoutes.disciplinary.detail(id)}/decisions`, payload)),
  outcomes: async (signal) => unwrap(await apiClient.get(`${ApiRoutes.disciplinary.cases}/outcomes`, { signal })),
  workspace: async (id) => unwrap(await apiClient.get(`${ApiRoutes.disciplinary.detail(id)}/workspace`)),
  implement: async (id, outcome, input) =>
    unwrap(await apiClient.patch(`${ApiRoutes.disciplinary.detail(id)}/outcomes/${outcome}/implementation`, input)),
  close: async (id, date, comments) =>
    unwrap(await apiClient.post(`${ApiRoutes.disciplinary.detail(id)}/close`, { date, comments })),
  analytics: async (signal) => unwrap(await apiClient.get(`${ApiRoutes.disciplinary.cases}/analytics`, { signal })),
  history: async (employeeId, signal) =>
    unwrap(
      await apiClient.get(`${ApiRoutes.disciplinary.cases}/employees/${encodeURIComponent(employeeId)}/history`, { signal }),
    ),
  list: (params = {}, options) => apiClient.get(`${ApiRoutes.disciplinary.cases}?${makeQueryParams(params)}`, options),
  get: async (id) => unwrap(await apiClient.get(ApiRoutes.disciplinary.detail(id))),
  createDraft: async (payload) => unwrap(await apiClient.post(ApiRoutes.disciplinary.cases, payload)),
  updateDraft: async (id, payload) => unwrap(await apiClient.patch(ApiRoutes.disciplinary.update(id), payload)),
  submit: async (id) => unwrap(await apiClient.post(ApiRoutes.disciplinary.submit(id), {})),
  transition: async (id, status, payload = {}) =>
    unwrap(await apiClient.post(ApiRoutes.disciplinary.transition(id), { ...payload, status })),
  submitReport: async (id, snapshot) => unwrap(await apiClient.post(ApiRoutes.disciplinary.reportSubmit(id), { snapshot })),
  decideApproval: async (id, action, payload = {}) =>
    unwrap(await apiClient.post(ApiRoutes.disciplinary.approval(id), { ...payload, action })),
  uploadEvidence: async (id, file, metadata = {}, onUploadProgress) => {
    const form = new FormData();
    form.append('file', file);
    Object.entries(metadata).forEach(([key, value]) => form.append(key, value));
    return unwrap(await apiClient.post(ApiRoutes.disciplinary.evidence(id), form, { onUploadProgress }));
  },
  downloadEvidence: (id) => apiClient.get(ApiRoutes.disciplinary.evidenceDownload(id), { responseType: 'blob' }),
};
