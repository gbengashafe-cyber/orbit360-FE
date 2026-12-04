/**
 * Shared frontend contracts for KPI, performance and appraisal workflows.
 *
 * These plain object factories keep the mock service and future API adapters
 * aligned without coupling the UI to the current backend column names.
 */
export const PERFORMANCE_STATUSES = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  SUBMITTED: 'SUBMITTED',
  RETURNED: 'RETURNED_FOR_EDIT',
  APPROVED: 'APPROVED',
  CLOSED: 'CLOSED',
};

export const createPerformanceCycle = (value = {}) => ({
  id: null,
  organisationId: null,
  name: '',
  reportingPeriod: '',
  startDate: null,
  endDate: null,
  reviewDeadline: null,
  status: PERFORMANCE_STATUSES.DRAFT,
  ...value,
});

export const createKpiDefinition = (value = {}) => ({
  id: null,
  organisationId: null,
  code: '',
  name: '',
  description: '',
  category: '',
  measurementType: 'NUMBER',
  unit: '',
  targetDirection: 'AT_LEAST',
  active: true,
  defaultWeight: 0,
  version: 1,
  ...value,
});

export const createObjective = (value = {}) => ({
  id: null,
  organisationId: null,
  departmentId: null,
  ownerEmployeeId: null,
  cycleId: null,
  title: '',
  description: '',
  status: PERFORMANCE_STATUSES.DRAFT,
  version: 1,
  ...value,
});

export const createKpiTemplate = (value = {}) => ({
  id: null,
  organisationId: null,
  name: '',
  description: '',
  kpiDefinitionIds: [],
  version: 1,
  active: true,
  ...value,
});

export const createKpiAssignment = (value = {}) => ({
  id: null,
  organisationId: null,
  employeeId: null,
  departmentId: null,
  cycleId: null,
  objectiveId: null,
  objectiveVersion: null,
  kpiDefinitionId: null,
  kpiVersion: 1,
  targetValue: null,
  weight: 0,
  startDate: null,
  endDate: null,
  currentValue: null,
  score: null,
  status: PERFORMANCE_STATUSES.DRAFT,
  ...value,
});

export const createScorecard = (value = {}) => ({
  id: null,
  organisationId: null,
  employeeId: null,
  cycleId: null,
  assignmentIds: [],
  overallScore: null,
  status: PERFORMANCE_STATUSES.DRAFT,
  version: 1,
  ...value,
});

export const createAchievement = (value = {}) => ({
  id: null,
  organisationId: null,
  employeeId: null,
  cycleId: null,
  assignmentId: null,
  achievedValue: null,
  achievementDate: null,
  comment: '',
  validationStatus: 'PENDING',
  evidenceIds: [],
  ...value,
});

export const createEvidence = (value = {}) => ({
  id: null,
  organisationId: null,
  employeeId: null,
  cycleId: null,
  fileName: '',
  fileType: '',
  fileSize: 0,
  storageReference: null,
  description: '',
  uploadedByUserId: null,
  uploadedAt: null,
  ...value,
});

export const createPerformanceValidation = (value = {}) => ({
  id: null,
  organisationId: null,
  achievementId: null,
  validatorUserId: null,
  status: 'PENDING',
  comment: '',
  validatedAt: null,
  ...value,
});

export const createCompetency = (value = {}) => ({
  id: null,
  organisationId: null,
  code: '',
  name: '',
  description: '',
  active: true,
  version: 1,
  ...value,
});

export const createAppraisalTemplate = (value = {}) => ({
  id: null,
  organisationId: null,
  name: '',
  description: '',
  competencyIds: [],
  ratingScaleId: null,
  active: true,
  version: 1,
  ...value,
});

export const createRatingScale = (value = {}) => ({
  id: null,
  organisationId: null,
  name: '',
  minimum: 1,
  maximum: 5,
  labels: [],
  active: true,
  version: 1,
  ...value,
});

export const createCalibrationRecord = (value = {}) => ({
  id: null,
  organisationId: null,
  cycleId: null,
  employeeId: null,
  appraisalId: null,
  previousRating: null,
  calibratedRating: null,
  reason: '',
  calibratedByUserId: null,
  ...value,
});

export const createImprovementPlan = (value = {}) => ({
  id: null,
  organisationId: null,
  employeeId: null,
  cycleId: null,
  appraisalId: null,
  objectives: [],
  reviewDate: null,
  status: PERFORMANCE_STATUSES.DRAFT,
  ...value,
});

export const createDevelopmentPlan = (value = {}) => ({
  id: null,
  organisationId: null,
  employeeId: null,
  cycleId: null,
  objectives: [],
  learningActivities: [],
  targetDate: null,
  status: PERFORMANCE_STATUSES.DRAFT,
  ...value,
});

export const createAuditRecord = (value = {}) => ({
  id: null,
  organisationId: null,
  recordType: '',
  recordId: null,
  action: '',
  actorUserId: null,
  recordVersion: null,
  createdAt: null,
  ...value,
});

export const createAppraisal = (value = {}) => ({
  id: null,
  organisationId: null,
  employeeId: null,
  cycleId: null,
  reviewerId: null,
  scorecardId: null,
  templateId: null,
  status: PERFORMANCE_STATUSES.DRAFT,
  overallRating: null,
  selfAssessment: '',
  managerAssessment: '',
  strengths: '',
  improvementAreas: '',
  version: 1,
  ...value,
});

export const createWorkflowEvent = (value = {}) => ({
  id: null,
  organisationId: null,
  recordType: '',
  recordId: null,
  previousStatus: null,
  newStatus: null,
  actorUserId: null,
  comment: '',
  createdAt: null,
  ...value,
});

export const createPerformanceRecordSet = (value = {}) => ({
  cycles: [],
  objectives: [],
  departmentalObjectives: [],
  objectiveHistory: [],
  kpis: [],
  kpiTemplates: [],
  assignments: [],
  scorecards: [],
  achievements: [],
  evidence: [],
  competencies: [],
  appraisalTemplates: [],
  appraisals: [],
  ratingScales: [],
  calibrationRecords: [],
  improvementPlans: [],
  developmentPlans: [],
  workflowHistory: [],
  auditHistory: [],
  ...value,
});
