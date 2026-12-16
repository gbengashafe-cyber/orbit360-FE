import { apiClient } from './apiClient';
import { ApiRoutes } from './apiRoutes';

export const leaveService = {
  async getLeaves(page = 1, rows = 10) {
    return apiClient.get(`${ApiRoutes.GetLeaves}?page=${page}&rows=${rows}`);
  },

  async getLeaveById(id) {
    return apiClient.get(ApiRoutes.getLeaveById(id));
  },

  async downloadDocument(id, documentId) {
    return apiClient.get(ApiRoutes.getLeaveDocument(id, documentId), { responseType: 'blob' });
  },

  async getLeavesByEmployee(employeeId, page = 1, rows = 10) {
    return apiClient.get(`${ApiRoutes.getLeavesByEmployee(employeeId)}?page=${page}&rows=${rows}`);
  },

  async createLeave(data) {
    return apiClient.post(ApiRoutes.CreateLeave, data);
  },

  async createLeaveMultipart(formData) {
    return apiClient.post(ApiRoutes.CreateLeave, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },

  async updateLeave(id, data) {
    return apiClient.put(ApiRoutes.updateLeave(id), data);
  },

  async deleteLeave(id) {
    return apiClient.delete(ApiRoutes.deleteLeave(id));
  },

  async getLeaveTypes() {
    return apiClient.get(ApiRoutes.GetLeaveTypes);
  },

  async getLeaveBalance(employeeId) {
    return apiClient.get(ApiRoutes.getLeaveBalance(employeeId));
  },

  async approveLeave(id, comment) {
    return apiClient.post(ApiRoutes.approveLeave(id), { comment: comment || null });
  },
  async rejectLeave(id, comment) {
    return apiClient.post(ApiRoutes.rejectLeave(id), { comment });
  },
  async calculateLeaveDays(data) {
    return apiClient.post(ApiRoutes.CalculateLeaveDays, data);
  },
};
