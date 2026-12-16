import { apiClient, makeQueryParams } from './apiClient';
import { ApiRoutes } from './apiRoutes';

export const loanService = {
  async requestEvent(id, eventType, effectiveDate) {
    return apiClient.post(ApiRoutes.loans.requestEvent(id), { eventType, effectiveDate });
  },
  async decideEvent(id, requestId, action, comment) {
    return apiClient.post(ApiRoutes.loans.decideEvent(id, requestId, action), { comment: comment || null });
  },
  async getLoans(page = 1, rows = 10) {
    return apiClient.get(`${ApiRoutes.getLoans}?page=${page}&rows=${rows}`);
  },

  async getLoanTypes() {
    return apiClient.get(ApiRoutes.loans.loanTypes);
  },

  async getMyLoans(options) {
    let endpoint = ApiRoutes.loans.getMyLoans;

    if (options) {
      const queryParams = makeQueryParams(options);
      endpoint = `${endpoint}?${queryParams}`;
    }

    if (options.signal) {
      return apiClient.get(endpoint, { signal: options.signal });
    }

    return apiClient.get(endpoint);
  },

  async cancelLoanRequest(loanId) {
    const endpoint = ApiRoutes.loans.cancelRequest(loanId);

    return apiClient.patch(endpoint);
  },

  async createLoanRequest(request) {
    return apiClient.post(ApiRoutes.loans.createRequest, request);
  },
  async updateLoanRequest(id, data) {
    return apiClient.put(ApiRoutes.loans.updateRequest(id), data);
  },

  async reviewLoan(id, data) {
    return apiClient.patch(ApiRoutes.loans.reviewRequest(id), data);
  },

  async getLoanDashboard() {
    return apiClient.get(`${ApiRoutes.GetLoanDashboard}`);
  },

  async getLoanById(id) {
    return apiClient.get(ApiRoutes.getLoans(id));
  },

  async createLoan(data) {
    return apiClient.post(ApiRoutes.CreateLoan, data);
  },

  async deleteLoan(id) {
    return apiClient.delete(ApiRoutes.deleteLoan(id));
  },

  async approveLoan(id, comment) {
    return apiClient.post(ApiRoutes.loans.approve(id), { comment: comment || null });
  },

  async rejectLoan(id, comment) {
    return apiClient.post(ApiRoutes.loans.reject(id), { comment });
  },
};
