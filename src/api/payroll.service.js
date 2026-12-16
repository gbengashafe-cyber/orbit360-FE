import { apiClient } from './apiClient';
import { ApiRoutes } from './apiRoutes';

export const payrollService = {
  async getPayrolls(page = 1, rows = 10) {
    return apiClient.get(`${ApiRoutes.payroll.list}?page=${page}&rows=${rows}`);
  },

  async getPayrollById(id) {
    return apiClient.get(ApiRoutes.payroll.get(id));
  },

  async getPayrollByEmployee({ id, page = 1, rows = 10 }) {
    return apiClient.get(`${ApiRoutes.getPayrollsByEmployee(id)}?page=${page}&rows=${rows}`);
  },

  async getPayrollByPeriod({ companyId, payPeriod, page = 1, rows = 20 }) {
    return apiClient.get(`${ApiRoutes.payroll.getCompanyPayrollsByPeriod(companyId, payPeriod)}?page=${page}&rows=${rows}`);
  },
  async getPayrollBatchByPeriod({ companyId, payPeriod }) {
    return apiClient.get(`${ApiRoutes.payroll.getCompanyBatchByPeriod(companyId, payPeriod)}`);
  },

  async generatePayroll(companyId, payPeriod) {
    return apiClient.post(ApiRoutes.payroll.generate, { companyId, payPeriod });
  },

  async regeneratePayroll(companyId, payPeriod) {
    return apiClient.post(ApiRoutes.payroll.regenerate, { companyId, payPeriod });
  },

  approvePayrollBatch: async (id, comment) => {
    return apiClient.post(ApiRoutes.payroll.approveBatch(id), { comment: comment || null });
  },
  rejectPayrollBatch: async (id, comment) => {
    return apiClient.post(ApiRoutes.payroll.rejectBatch(id), { comment });
  },
  requestOverride: (id) => apiClient.patch(ApiRoutes.payroll.requestOverride(id)),
  approveOverride: (id, comment) => apiClient.patch(ApiRoutes.payroll.approveOverride(id), { comment: comment || null }),
  rejectOverride: (id, comment) => apiClient.patch(ApiRoutes.payroll.rejectOverride(id), { comment }),

  async updatePayroll(id, data) {
    return apiClient.put(ApiRoutes.payroll.update(id), data);
  },

  async updatePayrollStatus(id, data) {
    return apiClient.put(ApiRoutes.updatePayrollStatus(id), data);
  },

  async deletePayroll(id) {
    return apiClient.delete(ApiRoutes.payroll.delete(id));
  },

  async payPayroll(id) {
    return apiClient.post(ApiRoutes.payroll.pay(id));
  },

  async uploadReport(report) {
    return apiClient.post(ApiRoutes.UploadPayrollReport, report);
  },

  async getUploadedPayrolls({ rows = 20, page = 1 } = { rows: 20, page: 1 }) {
    return apiClient.get(`${ApiRoutes.GetUploadedPayrollReports}?page=${page}&rows=${rows}`);
  },

  async downloadUploadedPayroll(id) {
    return apiClient.get(`${ApiRoutes.GetUploadedPayrollReports}/${id}/download`, { responseType: 'blob' });
  },

  async deleteUploadedPayroll(id) {
    return apiClient.delete(ApiRoutes.deleteUploadedPayrollReport(id));
  },
};
