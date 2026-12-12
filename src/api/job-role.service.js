import { apiClient } from './apiClient';
import { ApiRoutes } from './apiRoutes';

export const jobRoleService = {
  async getPermissionCatalog() {
    return apiClient.get('/v1/job-roles/permissions');
  },

  async getManagedJobRoles(page = 1, rows = 10) {
    return apiClient.get(`/v1/job-roles/manage?page=${page}&rows=${rows}`);
  },

  async getChangeRequests(page = 1, rows = 10) {
    return apiClient.get(`/v1/job-roles/change-requests?page=${page}&rows=${rows}`);
  },

  async getJobRoles({ page = 1, rows = 10, options } = { page: 1, rows: 10 }) {
    if (options && options.search) {
      return apiClient.get(`${ApiRoutes.GetJobRoles}?page=${page}&rows=${rows}&search=${options.search}`);
    }
    return apiClient.get(`${ApiRoutes.GetJobRoles}?page=${page}&rows=${rows}`);
  },

  async getJobRoleById(id) {
    return apiClient.get(ApiRoutes.GetJobRoleById(id));
  },

  async submitChange(id, data) {
    return apiClient.post(id ? `/v1/job-roles/${id}/change-requests` : '/v1/job-roles/change-requests', data);
  },

  async approveChange(id, comment) {
    return apiClient.post(`/v1/job-roles/change-requests/${id}/approval`, { comment: comment || null });
  },
  async rejectChange(id, comment) {
    return apiClient.post(`/v1/job-roles/change-requests/${id}/rejection`, { comment });
  },
};
