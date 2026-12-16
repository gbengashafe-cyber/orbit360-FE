import { apiClient } from './apiClient';
import { ApiRoutes } from './apiRoutes';

export const recruitmentService = {
  // Job Postings
  async getJobPostings(page = 1, rows = 10) {
    return apiClient.get(`${ApiRoutes.GetJobPostings}?page=${page}&rows=${rows}`);
  },

  async getJobPostingById(id) {
    return apiClient.get(ApiRoutes.getJobPostingById(id));
  },

  async createJobPosting(data) {
    console.log('Creating job posting with data:', data);
    const response = await apiClient.post(ApiRoutes.CreateJobPosting, data);
    console.log('Job posting created response:', response);
    return response;
  },

  async updateJobPosting(id, data) {
    return apiClient.put(ApiRoutes.updateJobPosting(id), data);
  },

  async approveJobPosting(id, comment) {
    return apiClient.post(ApiRoutes.jobPosting.approve(id), { comment: comment || null });
  },

  async rejectJobPosting(id, comment) {
    return apiClient.post(ApiRoutes.jobPosting.reject(id), { comment });
  },

  async closeJobPosting(id) {
    return apiClient.post(ApiRoutes.closeJobPosting(id));
  },

  async deleteJobPosting(id) {
    return apiClient.delete(ApiRoutes.deleteJobPosting(id));
  },

  // Job Applications
  async getJobApplications(page = 1, rows = 10) {
    return apiClient.get(`${ApiRoutes.GetJobApplications}?page=${page}&rows=${rows}`);
  },

  async getJobApplicationById(id) {
    return apiClient.get(ApiRoutes.getJobApplicationById(id));
  },

  async getApplicationsByJobPosting(jobPostingId, page = 1, rows = 10) {
    return apiClient.get(`${ApiRoutes.getApplicationsByJobPosting(jobPostingId)}?page=${page}&rows=${rows}`);
  },

  async getApplicationPipeline(jobPostingId) {
    return apiClient.get(ApiRoutes.getApplicationPipeline(jobPostingId));
  },

  async createJobApplication(data) {
    return apiClient.post(ApiRoutes.CreateJobApplication, data);
  },

  async updateApplicationStatus(id, status) {
    return apiClient.put(ApiRoutes.updateApplicationStatus(id), { status });
  },

  async scheduleInterview(id, interviewDate, interviewNotes) {
    return apiClient.post(ApiRoutes.scheduleInterview(id), {
      interview_date: interviewDate,
      interview_notes: interviewNotes,
    });
  },

  async sendOffer(id) {
    return apiClient.post(ApiRoutes.sendOffer(id));
  },

  async hireApplicant(id) {
    return apiClient.post(ApiRoutes.hireApplicant(id));
  },

  async rejectApplicant(id) {
    return apiClient.post(ApiRoutes.rejectApplicant(id));
  },

  async deleteJobApplication(id) {
    return apiClient.delete(ApiRoutes.deleteJobApplication(id));
  },

  // Applicants (Profile Management)
  async getApplicants(page = 1, rows = 10) {
    return apiClient.get(`${ApiRoutes.GetApplicants}?page=${page}&rows=${rows}`);
  },

  async getApplicantById(id) {
    return apiClient.get(ApiRoutes.getApplicantById(id));
  },

  async getApplicantByEmail(email) {
    return apiClient.get(`${ApiRoutes.GetApplicants}?email=${encodeURIComponent(email)}`);
  },

  async createApplicant(data) {
    return apiClient.post(ApiRoutes.CreateApplicant, data);
  },

  async updateApplicant(id, data) {
    return apiClient.put(ApiRoutes.updateApplicant(id), data);
  },

  async deleteApplicant(id) {
    return apiClient.delete(ApiRoutes.deleteApplicant(id));
  },

  // Dashboard
  async getDashboardStats() {
    return apiClient.get(ApiRoutes.GetRecruitmentDashboardStats);
  },
};
