import { apiClient, makeQueryParams } from './apiClient';
import { ApiRoutes } from './apiRoutes';

export const departmentService = {
  async getManagedDepartments(page = 1, rows = 10) {
    return apiClient.get(`/v1/departments/manage?page=${page}&rows=${rows}`);
  },
  async getChangeRequests(page = 1, rows = 10) {
    return apiClient.get(`/v1/departments/change-requests?page=${page}&rows=${rows}`);
  },
  async submitChange(id, data) {
    return apiClient.post(id ? `/v1/departments/${id}/change-requests` : '/v1/departments/change-requests', data);
  },
  async approveChange(id, comment) {
    return apiClient.post(`/v1/departments/change-requests/${id}/approval`, { comment: comment || null });
  },
  async rejectChange(id, comment) {
    return apiClient.post(`/v1/departments/change-requests/${id}/rejection`, { comment });
  },
  async getDepartments({ page = 1, rows = 10, options }) {
    if (options) {
      const queryParams = makeQueryParams(options);
      return apiClient.get(`${ApiRoutes.GetDepartments}?page=${page}&rows=${rows}&${queryParams}`);
    }

    return apiClient.get(`${ApiRoutes.GetDepartments}?page=${page}&rows=${rows}`);
  },

  async getDepartmentEmployees({ id, page = 1, rows = 10, options }, { signal }) {
    let endpoint = `${ApiRoutes.GetDepartmentEmployees(id)}?page=${page}&rows=${rows}`;

    if (options) {
      const queryParams = makeQueryParams(options);
      endpoint = `${endpoint}&${queryParams}`;
    }

    return apiClient.get(endpoint, { signal });
  },

  async getDepartmentJobRoles(departmentId, options = { page: 1, rows: 10 }, { signal } = {}) {
    let endpoint = ApiRoutes.department.jobRoles(departmentId);

    const queryParams = makeQueryParams(options);
    endpoint = `${endpoint}?${queryParams}`;

    return apiClient.get(endpoint, { signal });
  },

  async getDepartmentById(id) {
    return apiClient.get(ApiRoutes.GetDepartmentById(id));
  },

  async createDepartment(data) {
    return apiClient.post(ApiRoutes.CreateDepartment, data);
  },

  async updateDepartment(id, data) {
    return apiClient.put(ApiRoutes.UpdateDepartment(id), data);
  },

  async deleteDepartment(id) {
    return apiClient.delete(ApiRoutes.DeleteDepartment(id));
  },
};
