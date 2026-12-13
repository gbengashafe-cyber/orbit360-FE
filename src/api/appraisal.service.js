import { apiClient } from './apiClient';
import { ApiRoutes } from './apiRoutes';

export const appraisalService = {
  // Appraisals
  async getAppraisals(page = 1, rows = 10) {
    return apiClient.get(`${ApiRoutes.GetPerformanceAppraisals}?page=${page}&rows=${rows}`);
  },

  async getAppraisalById(id) {
    return apiClient.get(ApiRoutes.GetPerformanceAppraisalById(id));
  },

  async createAppraisal(data) {
    return apiClient.post(ApiRoutes.CreatePerformanceAppraisal, data);
  },

  async updateAppraisal(id, data) {
    return apiClient.put(ApiRoutes.UpdatePerformanceAppraisal(id), data);
  },

  async deleteAppraisal(id) {
    return apiClient.delete(ApiRoutes.DeletePerformanceAppraisal(id));
  },

  async submitAppraisal(id, data) {
    return apiClient.post(ApiRoutes.SubmitPerformanceAppraisal(id), data);
  },

  async reviewAppraisal(id, data) {
    return apiClient.post(ApiRoutes.ReviewPerformanceAppraisal(id), data);
  },

  // Appraisal Cycles
  async getAppraisalCycles(page = 1, rows = 10) {
    return apiClient.get(`${ApiRoutes.GetPerformanceCycles}?page=${page}&rows=${rows}`);
  },

  async getAppraisalCycleById(id) {
    return apiClient.get(ApiRoutes.GetPerformanceCycleById(id));
  },

  async createAppraisalCycle(data) {
    return apiClient.post(ApiRoutes.CreatePerformanceCycle, data);
  },

  async updateAppraisalCycle(id, data) {
    return apiClient.put(ApiRoutes.UpdatePerformanceCycle(id), data);
  },

  async activateAppraisalCycle(id) {
    return apiClient.post(ApiRoutes.ActivatePerformanceCycle(id));
  },

  async closeAppraisalCycle(id) {
    return apiClient.post(ApiRoutes.ClosePerformanceCycle(id));
  },

  // KPIs
  async getKPIs(page = 1, rows = 10) {
    return apiClient.get(`/v1/performance/kpis?page=${page}&rows=${rows}`);
  },

  async getKPIById(id) {
    return apiClient.get(`/v1/performance/kpis/${id}`);
  },

  async createKPI(data) {
    return apiClient.post('/v1/performance/kpis', data);
  },

  async updateKPI(id, data) {
    return apiClient.put(`/v1/performance/kpis/${id}`, data);
  },

  async deleteKPI(id) {
    return apiClient.delete(`/v1/performance/kpis/${id}`);
  },

  // Appraisal KPIs
  async getAppraisalKPIs(appraisalId) {
    return apiClient.get(`/v1/performance/appraisals/${appraisalId}/kpis`);
  },

  async updateAppraisalKPI(appraisalId, kpiId, data) {
    return apiClient.put(`/v1/performance/appraisals/${appraisalId}/kpis/${kpiId}`, data);
  },

  // Performance Dashboard
  async getPerformanceDashboard() {
    return apiClient.get(ApiRoutes.GetPerformanceDashboard);
  },

  // Filter operations (for legacy support)
  async filterAppraisals(filters) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, value);
      }
    });
    return apiClient.get(`${ApiRoutes.GetPerformanceAppraisals}?${params.toString()}`);
  },

  async filterAppraisalCycles(filters) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, value);
      }
    });
    return apiClient.get(`${ApiRoutes.GetPerformanceCycles}?${params.toString()}`);
  },

  async filterKPIs(filters) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, value);
      }
    });
    return apiClient.get(`/v1/performance/kpis?${params.toString()}`);
  },

  async listKpiLibrary(filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params.append(key, value);
    });
    return apiClient.get(`/v1/performance/kpis?${params.toString()}`);
  },

  async getKpiLibraryDefinition(id) {
    return apiClient.get(`/v1/performance/kpis/${id}`);
  },

  async createKpiLibraryDraft(data) {
    return apiClient.post('/v1/performance/kpis', data);
  },

  async updateKpiLibraryVersion(id, versionId, data) {
    return apiClient.put(`/v1/performance/kpis/${id}/versions/${versionId}`, data);
  },

  async submitKpiLibraryVersion(id, versionId, expectedRecordVersion) {
    return apiClient.post(`/v1/performance/kpis/${id}/versions/${versionId}/submit`, { expectedRecordVersion });
  },

  async returnKpiLibraryVersion(id, versionId, expectedRecordVersion, comment) {
    return apiClient.post(`/v1/performance/kpis/${id}/versions/${versionId}/return`, { expectedRecordVersion, comment });
  },

  async publishKpiLibraryVersion(id, versionId, expectedRecordVersion) {
    return apiClient.post(`/v1/performance/kpis/${id}/versions/${versionId}/publish`, { expectedRecordVersion });
  },

  async deactivateKpiLibraryVersion(id, versionId, expectedRecordVersion) {
    return apiClient.post(`/v1/performance/kpis/${id}/versions/${versionId}/deactivate`, { expectedRecordVersion });
  },

  async archiveKpiLibraryVersion(id, versionId, expectedRecordVersion) {
    return apiClient.post(`/v1/performance/kpis/${id}/versions/${versionId}/archive`, { expectedRecordVersion });
  },

  async createKpiLibraryVersion(id) {
    return apiClient.post(`/v1/performance/kpis/${id}/versions`, {});
  },
};
