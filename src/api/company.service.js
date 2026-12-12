import { apiClient, makeQueryParams } from './apiClient';
import { ApiRoutes } from './apiRoutes';

export const companyService = {
  async getManagedCompanies(page = 1, rows = 10) {
    return apiClient.get(`/v1/companies/manage?page=${page}&rows=${rows}`);
  },
  async getCompanyById(id) {
    return apiClient.get(ApiRoutes.company.getCompanyById(id));
  },
  async getChangeRequests(page = 1, rows = 10) {
    return apiClient.get(`/v1/companies/change-requests?page=${page}&rows=${rows}`);
  },
  async submitChange(id, data) {
    return apiClient.post(id ? `/v1/companies/${id}/change-requests` : '/v1/companies/change-requests', data);
  },
  async approveChange(id, comment) {
    return apiClient.post(`/v1/companies/change-requests/${id}/approval`, { comment: comment || null });
  },
  async rejectChange(id, comment) {
    return apiClient.post(`/v1/companies/change-requests/${id}/rejection`, { comment });
  },
  async getCompanies({ page = 1, rows = 25, options } = { page: 1, rows: 25 }) {
    const endpoint = ApiRoutes.company.getCompanies;

    if (options) {
      const queryParams = makeQueryParams(options);
      return apiClient.get(`${endpoint}?page=${page}&rows=${rows}&${queryParams}`);
    }
    return apiClient.get(`${endpoint}?page=${page}&rows=${rows}`);
  },

  async getCompanyDepartments(companyId, options) {
    const endpoint = ApiRoutes.company.getCompanyDepartment(companyId);

    const queryParams = makeQueryParams(options);
    return apiClient.get(`${endpoint}?${queryParams}`);
  },
};
