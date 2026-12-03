import { apiClient } from './apiClient';
import { ApiRoutes } from './apiRoutes';

export const userService = {
  async getCurrentUser() {
    return apiClient.get(ApiRoutes.GetCurrentUser);
  },

  async getUsers(page = 1, rows = 10) {
    return apiClient.get(`${ApiRoutes.GetUsers}?page=${page}&rows=${rows}`);
  },

  async getUserById(id) {
    return apiClient.get(ApiRoutes.GetUserById(id));
  },

  async createUser(data) {
    return apiClient.post(ApiRoutes.user.createUser, data);
  },

  async updateUser(id, data) {
    return apiClient.put(ApiRoutes.UpdateUser(id), data);
  },

  async getChangeRequests(page = 1, rows = 10) {
    return apiClient.get(`/v1/users/change-requests?page=${page}&rows=${rows}`);
  },

  async submitCreationRequest(data) {
    return apiClient.post('/v1/users/change-requests', data);
  },

  async submitChangeRequest(id, data) {
    return apiClient.post(`/v1/users/${id}/change-requests`, data);
  },

  async approveChangeRequest(id, comment) {
    return apiClient.post(`/v1/users/change-requests/${id}/approval`, { comment: comment || null });
  },
  async rejectChangeRequest(id, comment) {
    return apiClient.post(`/v1/users/change-requests/${id}/rejection`, { comment });
  },

  async deleteUser(id) {
    return apiClient.delete(ApiRoutes.DeleteUser(id));
  },

  async login(email, password) {
    return apiClient.post(ApiRoutes.Login, { email, password });
  },

  async logout() {
    return apiClient.post(ApiRoutes.Logout);
  },

};
