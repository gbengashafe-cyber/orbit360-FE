export class ApiRoutes {
  // static BASE_URL = import.meta.env.VITE_REACT_APP_API_URL;
  static BASE_URL = window.RUNTIME_CONFIG?.API_URL;

  static GetDashboard = '/v1/dashboard';
  static GetHRDashboard = '/v1/hr-dashboard';

  // Authentication
  static Login = '/auth/login';
  static RefreshToken = '/auth/refresh';
  static Logout = '/auth/logout';
  static GetCurrentUser = '/auth/me';

  static pendingAuthorization = {
    pendingItems: '/v1/pending-authorization',
    counts: '/v1/pending-authorization/counts',
    modulePending: (moduleName) => `/v1/pending-authorization/${moduleName}`,
  };

  // Users
  static GetUsers = '/v1/users';
  static getUserById = (id) => `/v1/users/${id}`;
  static updateUser = (id) => `/v1/users/${id}`;
  static deleteUser = (id) => `/v1/users/${id}`;

  static user = { createUser: '/v1/users' };

  // Employees
  static GetEmployees = '/v1/employees';
  static getEmployeeById = (id) => `/v1/employees/${id}`;
  static CreateEmployee = '/v1/employees';
  static updateEmployee = (id) => `/v1/employees/${id}`;
  static deleteEmployee = (id) => `/v1/employees/${id}`;

  static employee = {
    userEmployeeRecord: '/v1/employees/me',
    getEmployees: '/v1/employees',
    getActiveEmployees: '/v1/employees/directory',
    modificationRequest: (id) => `/v1/employees/${id}`,
    payrolls: (id) => `/v1/employees/${id}/payrolls`,
    approve: (id) => `/v1/employees/maintenance/${id}/approval`,
    reject: (id) => `/v1/employees/maintenance/${id}/rejection`,
  };

  // Departments
  static GetDepartments = '/v1/departments';
  static getDepartmentById = (id) => `/v1/departments/${id}`;
  static getDepartmentEmployees = (id) => `/v1/departments/${id}/employees`;
  static CreateDepartment = '/v1/departments';
  static updateDepartment = (id) => `/v1/departments/${id}`;
  static deleteDepartment = (id) => `/v1/departments/${id}`;

  static department = {
    jobRoles: (departmentId) => `/v1/departments/${departmentId}/job-roles`,
  };

  // Job Roles/Positions
  static GetJobRoles = '/v1/job-roles';
  static getJobRoleById = (id) => `/v1/job-roles/${id}`;
  static CreateJobRole = '/v1/job-roles';
  static UpdateJobRole = (id) => `/v1/job-roles/${id}`;
  static DeleteJobRole = (id) => `/v1/job-roles/${id}`;

  // Recruitment - Job Postings
  static GetJobPostings = '/v1/recruitment/postings';
  static getJobPostingById = (id) => `/v1/recruitment/postings/${id}`;
  static CreateJobPosting = '/v1/recruitment/postings';
  static updateJobPosting = (id) => `/v1/recruitment/postings/${id}`;
  static deleteJobPosting = (id) => `/v1/recruitment/postings/${id}`;
  static closeJobPosting = (id) => `/v1/recruitment/postings/${id}/close`;

  static jobPosting = {
    approve: (id) => `/v1/recruitment/postings/${id}/approval`,
    reject: (id) => `/v1/recruitment/postings/${id}/rejection`,
  };

  // Recruitment - Job Applications
  static GetJobApplications = '/v1/recruitment/applications';
  static getJobApplicationById = (id) => `/v1/recruitment/applications/${id}`;
  static CreateJobApplication = '/v1/recruitment/applications';
  static deleteJobApplication = (id) => `/v1/recruitment/applications/${id}`;
  static getApplicationsByJobPosting = (jobPostingId) => `/v1/recruitment/applications/by-posting/${jobPostingId}`;
  static getApplicationPipeline = (jobPostingId) => `/v1/recruitment/applications/pipeline/${jobPostingId}`;
  static updateApplicationStatus = (id) => `/v1/recruitment/applications/${id}/status`;
  static scheduleInterview = (id) => `/v1/recruitment/applications/${id}/schedule-interview`;
  static sendOffer = (id) => `/v1/recruitment/applications/${id}/send-offer`;
  static hireApplicant = (id) => `/v1/recruitment/applications/${id}/hire`;
  static rejectApplicant = (id) => `/v1/recruitment/applications/${id}/reject`;

  // Recruitment - Applicants (Profile Management)
  static GetApplicants = '/v1/recruitment/applicants';
  static getApplicantById = (id) => `/v1/recruitment/applicants/${id}`;
  static CreateApplicant = '/v1/recruitment/applicants';
  static updateApplicant = (id) => `/v1/recruitment/applicants/${id}`;
  static deleteApplicant = (id) => `/v1/recruitment/applicants/${id}`;

  // Recruitment - Dashboard
  static GetRecruitmentDashboardStats = '/v1/recruitment/dashboard/stats';

  // Leave Management
  static GetLeaves = '/v1/leaves';
  static getLeaveById = (id) => `/v1/leaves/${id}`;
  static getLeaveDocument = (id, documentId) => `/v1/leaves/${id}/documents/${documentId}`;
  static CreateLeave = '/v1/leaves';
  static updateLeave = (id) => `/v1/leaves/${id}`;
  static deleteLeave = (id) => `/v1/leaves/${id}`;
  static getLeavesByEmployee = (employeeId) => `/v1/leaves/employee/${employeeId}`;
  static GetLeaveTypes = '/v1/leaves/types';
  static getLeaveBalance = (employeeId) => `/v1/leaves/balance/${employeeId}`;
  static CalculateLeaveDays = '/v1/leaves/calculate/days';
  static approveLeave = (id) => `/v1/leaves/${id}/approval`;
  static rejectLeave = (id) => `/v1/leaves/${id}/rejection`;

  // Exit Management
  static GetExits = '/v1/exits';
  static getExitById = (id) => `/v1/exits/${id}`;
  static CreateExit = '/v1/exits';
  static updateExit = (id) => `/v1/exits/${id}`;
  static deleteExit = (id) => `/v1/exits/${id}`;
  static getExitsByEmployee = (employeeId) => `/v1/exits/employee/${employeeId}`;
  static approveExitReview = (id) => `/v1/exits/${id}/review/approval`;
  static rejectExitReview = (id) => `/v1/exits/${id}/review/rejection`;
  static approveExit = (id) => `/v1/exits/${id}/approval`;
  static rejectExit = (id) => `/v1/exits/${id}/rejection`;

  // HR Documents
  static InitializeDocuments = '/v1/hr-documents/initialize';
  static GetDocuments = '/v1/hr-documents/documents';
  static GetDocumentById = (id) => `/v1/hr-documents/documents/${id}`;
  static CreateDocument = '/v1/hr-documents/documents';
  static updateDocument = (id) => `/v1/hr-documents/documents/${id}`;
  static deleteDocument = (id) => `/v1/hr-documents/documents/${id}`;
  static GetFolders = '/v1/hr-documents/folders';
  static GetFolderById = (id) => `/v1/hr-documents/folders/${id}`;
  static CreateFolder = '/v1/hr-documents/folders';
  static UpdateFolder = (id) => `/v1/hr-documents/folders/${id}`;
  static deleteFolder = (id) => `/v1/hr-documents/folders/${id}`;

  static HRDocuments = '/v1/hr-documents';

  static hrDocumentDeletionRequests = {
    pending: '/v1/hr-documents/deletion-requests/pending',
    approve: (id) => `/v1/hr-documents/deletion-requests/${id}/approve`,
    reject: (id) => `/v1/hr-documents/deletion-requests/${id}/reject`,
  };

  // Onboarding
  static GetOnboardings = '/v1/onboardings';
  static getOnboardingById = (id) => `/v1/onboardings/${id}`;
  static CreateOnboarding = '/v1/onboardings';
  static updateOnboarding = (id) => `/v1/onboardings/${id}`;
  static deleteOnboarding = (id) => `/v1/onboardings/${id}`;
  static getOnboardingsByEmployee = (employeeId) => `/v1/onboardings/employee/${employeeId}`;

  // Payroll
  static GetPayrolls = '/v1/payrolls';
  static GetPayrollById = (id) => `/v1/payrolls/${id}`;
  static UpdatePayroll = (id) => `/v1/payrolls/${id}`;
  static updatePayrollStatus = (id) => `/v1/payrolls/${id}/status`;
  static DeletePayroll = (id) => `/v1/payrolls/${id}`;
  static getPayrollsByEmployee = (id) => `/v1/payrolls/employees/${id}`;

  static PayPayroll = (id) => `/v1/payrolls/${id}/pay`;
  static UploadPayrollReport = `/v1/payrolls/uploads`;
  static GetUploadedPayrollReports = `/v1/payrolls/uploads`;
  static deleteUploadedPayrollReport = (id) => `/v1/payrolls/uploads/${id}`;

  static payroll = {
    generate: '/v1/payrolls',
    regenerate: '/v1/payrolls?overwrite=true',
    approveBatch: (id) => `/v1/payrolls/${id}/approval`,
    rejectBatch: (id) => `/v1/payrolls/${id}/rejection`,
    requestOverride: (id) => `/v1/payrolls/${id}/override-request`,
    approveOverride: (id) => `/v1/payrolls/${id}/override-approval`,
    rejectOverride: (id) => `/v1/payrolls/${id}/override-rejection`,
    getCompanyBatchByPeriod: (companyId, period) => `/v1/payrolls/companies/${companyId}/batches/periods/${period}`,
    getCompanyPayrollsByPeriod: (companyId, payPeriod) => `/v1/payrolls/companies/${companyId}/periods/${payPeriod}`,
  };

  // Deductions
  static GetDeductions = '/v1/deductions';
  static GetDeductionById = (id) => `/v1/deductions/${id}`;
  static CreateDeduction = '/v1/deductions';
  static UpdateDeduction = (id) => `/v1/deductions/${id}`;
  static DeleteDeduction = (id) => `/v1/deductions/${id}`;

  // Loans
  static getLoans = '/v1/loans';
  static GetLoanDashboard = '/v1/loans/dashboard';
  static GetLoanById = (id) => `/v1/loans/${id}`;
  static CreateLoan = '/v1/loans';
  static UpdateLoan = (id) => `/v1/loans/${id}`;
  static deleteLoan = (id) => `/v1/loans/${id}`;

  static loans = {
    requestEvent: (id) => `/v1/loans/${id}/events`,
    decideEvent: (id, requestId, action) =>
      `/v1/loans/${id}/events/${requestId}/${action === 'approve' ? 'approval' : 'rejection'}`,
    createRequest: '/v1/employees/loans',
    updateRequest: (id) => `/v1/employees/loans/${id}`,
    cancelRequest: (loanId) => `/v1/employees/loans/${loanId}/cancellation`,
    reviewRequest: (loanId) => `/v1/loans/${loanId}/reviews`,
    getMyLoans: '/v1/employees/loans',
    approve: (id) => `/v1/loans/${id}/approval`,
    reject: (id) => `/v1/loans/${id}/rejection`,
    loanTypes: '/v1/loans/types',
  };

  // Complaints
  static complaints = {
    list: '/v1/complaints',
    mine: '/v1/complaints/me',
    counts: '/v1/complaints/counts',
    byId: (id) => `/v1/complaints/${id}`,
    create: '/v1/complaints',
    review: (id) => `/v1/complaints/${id}/review`,
    approve: (id) => `/v1/complaints/${id}/approve`,
    reject: (id) => `/v1/complaints/${id}/reject`,
  };

  // Performance Management
  static GetPerformanceDashboard = '/v1/performance/dashboard';
  static GetPerformanceGoals = '/v1/performance/goals';
  static GetPerformanceGoalById = (id) => `/v1/performance/goals/${id}`;
  static CreatePerformanceGoal = '/v1/performance/goals';
  static UpdatePerformanceGoal = (id) => `/v1/performance/goals/${id}`;
  static DeletePerformanceGoal = (id) => `/v1/performance/goals/${id}`;
  static UpdatePerformanceGoalProgress = (id) => `/v1/performance/goals/${id}/progress`;
  static GetPerformanceCycles = '/v1/performance/cycles';
  static getPerformanceCycleById = (id) => `/v1/performance/cycles/${id}`;
  static CreatePerformanceCycle = '/v1/performance/cycles';
  static updatePerformanceCycle = (id) => `/v1/performance/cycles/${id}`;
  static activatePerformanceCycle = (id) => `/v1/performance/cycles/${id}/activate`;
  static closePerformanceCycle = (id) => `/v1/performance/cycles/${id}/close`;
  static GetPerformanceAppraisals = '/v1/performance/appraisals';
  static getPerformanceAppraisalById = (id) => `/v1/performance/appraisals/${id}`;
  static CreatePerformanceAppraisal = '/v1/performance/appraisals';
  static updatePerformanceAppraisal = (id) => `/v1/performance/appraisals/${id}`;
  static deletePerformanceAppraisal = (id) => `/v1/performance/appraisals/${id}`;
  static submitPerformanceAppraisal = (id) => `/v1/performance/appraisals/${id}/submit`;
  static reviewPerformanceAppraisal = (id) => `/v1/performance/appraisals/${id}/review`;

  // Training Requests
  static TrainingRequests = '/v1/training-requests';
  static SubmitTrainingRequest = () => `${ApiRoutes.TrainingRequests}`;
  static getTrainingRequest = (id) => `${ApiRoutes.TrainingRequests}/${id}`;
  static deleteTrainingRequest = (id) => `${ApiRoutes.TrainingRequests}/${id}`;

  static training = {
    approveSupervisor: (id) => `${ApiRoutes.TrainingRequests}/${id}/supervisor/approval`,
    rejectSupervisor: (id) => `${ApiRoutes.TrainingRequests}/${id}/supervisor/rejection`,
    approveHr: (id) => `${ApiRoutes.TrainingRequests}/${id}/hr/approval`,
    rejectHr: (id) => `${ApiRoutes.TrainingRequests}/${id}/hr/rejection`,
    approveFinal: (id) => `${ApiRoutes.TrainingRequests}/${id}/final/approval`,
    rejectFinal: (id) => `${ApiRoutes.TrainingRequests}/${id}/final/rejection`,
    employeeRequests: '/v1/employees/training-requests',
  };

  // Companies

  static company = {
    getCompanies: '/v1/companies',
    getCompanyDepartment: (id) => `/v1/companies/${id}/departments`,
    getCompanyById: (id) => `/v1/companies/${id}`,
    createCompany: '/v1/companies',
    updateCompany: (id) => `/v1/companies/${id}`,
    deleteCompany: (id) => `/v1/companies/${id}`,
  };
  // Health Check
  static Health = '/health';

  static notifications = {
    feed: '/v1/notifications',
    unreadCount: '/v1/notifications/unread-count',
    markAllRead: '/v1/notifications/read-all',
    markRead: (id) => `/v1/notifications/${id}/read`,
    markUnread: (id) => `/v1/notifications/${id}/unread`,
    preferences: '/v1/notifications/preferences',
    realtime: '/v1/notifications/realtime',
    acknowledgeRealtime: '/v1/notifications/realtime/acknowledge',
  };
}

export const apiRoutes = ApiRoutes;
