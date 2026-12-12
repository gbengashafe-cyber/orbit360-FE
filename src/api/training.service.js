import { makeQueryParams } from './apiClient';
import { ApiRoutes } from './apiRoutes';
import { apiClient, apiRoutes } from './index';

export const trainingService = {
  submitRequest: (requestData) => {
    return apiClient.post(ApiRoutes.TrainingRequests, requestData);
  },

  getRequests: (options) => {
    const params = makeQueryParams(options);

    const url = `${apiRoutes.TrainingRequests}?${params}`;
    return apiClient.get(url);
  },

  getRequestsByEmployee: (options) => {
    const params = makeQueryParams(options);

    const url = `${apiRoutes.training.employeeRequests}?${params}`;
    return apiClient.get(url);
  },

  getRequestById: async (requestId) => {
    return await apiClient.get(apiRoutes.GetTrainingRequest(requestId));
  },

  approveSupervisor: (id, comment) => apiClient.post(ApiRoutes.training.approveSupervisor(id), { comment: comment || null }),
  rejectSupervisor: (id, comment) => apiClient.post(ApiRoutes.training.rejectSupervisor(id), { comment }),
  approveFinal: (id, comment) => apiClient.post(ApiRoutes.training.approveFinal(id), { comment: comment || null }),
  rejectFinal: (id, comment) => apiClient.post(ApiRoutes.training.rejectFinal(id), { comment }),
  approveHr: (id, comment) => apiClient.post(ApiRoutes.training.approveHr(id), { comment: comment || null }),
  rejectHr: (id, comment) => apiClient.post(ApiRoutes.training.rejectHr(id), { comment }),

  deleteRequest: async (requestId) => {
    try {
      const response = await apiClient.delete(apiRoutes.DeleteTrainingRequest(requestId));
      return response;
    } catch (error) {
      console.error('Error deleting training request:', error);
      throw error;
    }
  },
};
