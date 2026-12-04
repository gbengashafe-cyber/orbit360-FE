import { templateSeed, mutateTemplate, assignTemplate } from './kpi-templates.js';
import { transitionScorecard } from './kpi-approvals.js';
import { mutateAmendment } from './kpi-amendments.js';
import { mutateAchievement } from './achievement-submissions.js';
import { validateAction } from './performance-validation.js';
import { changeFeedback } from './feedback.js';
import { librarySeed, mutateKpi, eligibleKpi, advanceEffectiveVersions } from './kpi-library.js';
import { corporateSeed, departmentalSeed, changeObjective, selectable, has, people } from './objectives.js';
import { employees } from './cycles.js';
import { applyCycle, blankCycle, choices } from './cycles.js';
import {
  createAchievement,
  createAppraisal,
  createEvidence,
  createKpiAssignment,
  createPerformanceCycle,
  createPerformanceRecordSet,
  createScorecard,
} from './contracts.js';

const initialData = createPerformanceRecordSet({
  objectives: corporateSeed,
  departmentalObjectives: departmentalSeed,
  objectiveHistory: [...corporateSeed, ...departmentalSeed].map((record) => ({
    record,
    action: 'initial version',
    actor: 'mock-planning',
    date: '2026-01-01T09:00:00Z',
    comment: '',
  })),
  cycles: [
    ...[
      ['cycle-2026-q1', 2026, 'ACTIVE'],
      ['cycle-2025-q1', 2025, 'CLOSED'],
      ['cycle-2027-q1', 2027, 'PENDING_APPROVAL'],
      ['cycle-2028-q1', 2028, 'APPROVED'],
    ].map(([id, year, status]) =>
      createPerformanceCycle({
        ...blankCycle(),
        id,
        organisationId: 'org-demo',
        version: 1,
        status,
        ...Object.fromEntries(Object.entries(choices).map(([key, options]) => [key, options[0]])),
        name: year + ' Quarter 1 Performance Cycle',
        code: 'Q1-' + year,
        type: 'Quarterly',
        frequency: 'At cycle end',
        reportingPeriod: 'Q1 ' + year,
        startDate: year + '-01-01',
        endDate: year + '-03-31',
        assignmentOpen: year + '-01-02',
        assignmentClose: year + '-01-09',
        acknowledge: year + '-01-12',
        midReview: year + '-02-16',
        periods: [{ updates: year + '-03-30', validations: year + '-03-31' }],
        selfOpen: year + '-04-01',
        selfClose: year + '-04-03',
        manager: year + '-04-06',
        second: year + '-04-08',
        calibration: year + '-04-10',
        final: year + '-04-15',
        reviewDeadline: year + '-04-15',
        employeeAck: year + '-04-17',
        appeal: year + '-04-22',
        submittedBy: 'mock-hr-officer',
      }),
    ),
  ],
  kpiTemplates: [templateSeed],
  kpis: librarySeed,
  kpiPublications: librarySeed.filter((k) => ['ACTIVE', 'ARCHIVED'].includes(k.status)).map((k) => ({ ...k, status: 'ACTIVE' })),
  assignments: [
    createKpiAssignment({
      id: 'assignment-demo-1',
      objectiveId: 'dept-service',
      objectiveVersion: 1,
      organisationId: 'org-demo',
      employeeId: 'employee-demo-1',
      departmentId: 'department-operations',
      cycleId: 'cycle-2026-q1',
      kpiDefinitionId: 'kpi-customer-resolution',
      targetValue: 90,
      weight: 40,
      startDate: '2026-01-01',
      endDate: '2026-03-31',
      currentValue: 84,
      status: 'ACTIVE',
    }),
    createKpiAssignment({
      id: 'assignment-demo-2',
      organisationId: 'org-demo',
      employeeId: 'employee-demo-1',
      departmentId: 'department-operations',
      cycleId: 'cycle-2026-q1',
      kpiDefinitionId: 'kpi-control-quality',
      targetValue: 95,
      weight: 60,
      startDate: '2026-01-01',
      endDate: '2026-03-31',
      currentValue: 92,
      status: 'ACTIVE',
    }),
  ],
  achievements: [
    createAchievement({
      id: 'achievement-demo-1',
      organisationId: 'org-demo',
      employeeId: 'employee-demo-1',
      cycleId: 'cycle-2026-q1',
      assignmentId: 'assignment-demo-1',
      achievedValue: 84,
      achievementDate: '2026-03-20',
      validationStatus: 'VALIDATED',
    }),
  ],
  scorecards: [
    createScorecard({
      id: 'scorecard-demo-1',
      organisationId: 'org-demo',
      employeeId: 'employee-demo-1',
      cycleId: 'cycle-2026-q1',
      assignmentIds: ['assignment-demo-1', 'assignment-demo-2'],
      overallScore: 89,
      status: 'ACTIVE',
    }),
  ],
  kpiAmendments: [],
  amendmentHistory: [],
  appraisals: [
    createAppraisal({
      id: 'appraisal-demo-1',
      organisationId: 'org-demo',
      employeeId: 'employee-demo-1',
      cycleId: 'cycle-2026-q1',
      reviewerId: 'user-manager-1',
      scorecardId: 'scorecard-demo-1',
      status: 'SUBMITTED',
      overallRating: 4,
      version: 1,
    }),
  ],
});

const clone = (value) => JSON.parse(JSON.stringify(value));
let records = clone(initialData);

// Cycle planning and strategic alignment use separate fictional browser datasets.
const cycleStorageKey = 'orbit360-demo-performance-cycles-v1';
function loadCycles() {
  if (typeof window === 'undefined') return;
  const saved = window.localStorage.getItem(cycleStorageKey);
  if (saved) {
    const { cycles, auditHistory } = JSON.parse(saved);
    records.cycles = cycles;
    records.auditHistory = auditHistory;
  }
}
loadCycles();

const strategyKey = 'orbit360-demo-strategy-v1';
function loadStrategy() {
  if (typeof window === 'undefined') return;
  const saved = window.localStorage.getItem(strategyKey);
  if (saved) {
    const stored = JSON.parse(saved);
    if (!stored.collections) {
      Object.assign(records, stored);
      return;
    }
    const { collections, documents } = stored;
    const hydrated = JSON.parse(collections, (key, value) =>
      key === 'data' && typeof value === 'number' ? documents[value] : value,
    );
    Object.assign(records, hydrated);
  }
}
loadStrategy();
const libraryKey = 'orbit360-demo-kpi-library-v1';
function loadLibrary() {
  if (typeof window === 'undefined') return;
  const raw = window.localStorage.getItem(libraryKey);
  if (raw) Object.assign(records, JSON.parse(raw));
  advanceEffectiveVersions(records);
}
loadLibrary();

function commitStrategy(operation) {
  loadCycles();
  loadStrategy();
  loadLibrary();
  const changes = clone({
    objectives: records.objectives,
    departmentalObjectives: records.departmentalObjectives,
    objectiveHistory: records.objectiveHistory,
    assignments: records.assignments,
    scorecards: records.scorecards,
    kpiTemplates: records.kpiTemplates,
    approvalHistory: records.approvalHistory || [],
    kpiAmendments: records.kpiAmendments || [],
    amendmentHistory: records.amendmentHistory || [],
    achievementHistory: records.achievementHistory || [],
    feedback: records.feedback || [],
    feedbackHistory: records.feedbackHistory || [],
  });
  const result = operation({ ...records, ...changes });
  if (typeof window !== 'undefined') {
    // Keep one document payload even when several historical versions reference it.
    const documentIds = new Map();
    const collections = JSON.stringify(changes, (key, value) => {
      if (key !== 'data' || typeof value !== 'string') return value;
      if (!documentIds.has(value)) documentIds.set(value, documentIds.size);
      return documentIds.get(value);
    });
    try {
      window.localStorage.setItem(strategyKey, JSON.stringify({ collections, documents: [...documentIds.keys()] }));
    } catch {
      throw Error('Browser storage is unavailable or full. This change could not be saved.');
    }
  }
  Object.assign(records, changes);
  return clone(result);
}

const findById = (collection, id) => records[collection].find((item) => item.id === id) || null;

const getScorecard = (employeeId, cycleId) =>
  records.scorecards.find((scorecard) => scorecard.employeeId === employeeId && scorecard.cycleId === cycleId) || null;

export const performanceMockService = {
  reset() {
    records = clone(initialData);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(cycleStorageKey);
      window.localStorage.removeItem(strategyKey);
      window.localStorage.removeItem(libraryKey);
    }
  },

  changeKpi(user, action, input, comment) {
    loadLibrary();
    loadStrategy();
    const working = clone({ kpis: records.kpis, kpiPublications: records.kpiPublications });
    const result = mutateKpi({ ...records, ...working }, user, action, input, comment);
    if (typeof window !== 'undefined') window.localStorage.setItem(libraryKey, JSON.stringify(working));
    Object.assign(records, working);
    return result;
  },
  changeTemplate(user, action, input) {
    return commitStrategy((db) => mutateTemplate(db, user, action, input));
  },
  assignTemplate(user, input) {
    return commitStrategy((db) => assignTemplate(db, user, input));
  },
  changeScorecard(user, action, scorecard, comment) {
    return commitStrategy((db) => transitionScorecard(db, user, action, scorecard, comment));
  },
  changeAmendment(user, action, request, comment) {
    return commitStrategy((db) => mutateAmendment(db, user, action, request, comment));
  },
  changeAchievement(user, action, input) {
    return commitStrategy((db) => mutateAchievement(db, user, action, input));
  },
  validateAchievement(user, action, input) {
    return commitStrategy((db) => validateAction(db, user, action, input));
  },
  changeFeedback(user, action, input) {
    return commitStrategy((db) => changeFeedback(db, user, action, input));
  },
  changeObjective(user, kind, action, input, comment) {
    return commitStrategy((working) => changeObjective(working, user, kind, action, input, comment));
  },
  objectivesForAssignment(cycleId, departmentId) {
    return clone(selectable(records, cycleId, departmentId));
  },
  draftAlignedKpi(user, { cycleId, employeeId, kpiDefinitionId, objectiveId }) {
    return commitStrategy((working) => {
      if (!user?.id || !has(user, 'VIEW_KPI_KPI_ASSIGNMENT') || !has(user, 'MANAGE_KPI_ASSIGNMENTS'))
        throw Error('Assignment permission required.');
      const employee = employees.find(([id]) => id === employeeId);
      const departmentId = 'department-' + employee?.[2]?.toLowerCase();
      const kpi = working.kpis.find((k) => k.id === kpiDefinitionId && eligibleKpi(k, employee));
      const objective = selectable(working, cycleId, departmentId).find((o) => o.id === objectiveId);
      if (!people[employeeId] || !kpi || !objective)
        throw Error('Choose an employee, KPI and approved objective in the same cycle.');
      if (
        working.assignments.some(
          (a) => a.cycleId === cycleId && a.employeeId === employeeId && a.kpiDefinitionId === kpiDefinitionId,
        )
      )
        throw Error('This employee already has this KPI in the cycle.');
      const assignment = createKpiAssignment({
        id: crypto.randomUUID(),
        employeeId,
        departmentId,
        organisationId: objective.organisationId,
        cycleId,
        kpiDefinitionId,
        kpiVersion: kpi.version,
        weight: kpi.defaultWeight,
        objectiveId,
        objectiveVersion: objective.version,
        status: 'DRAFT',
        targetValue: Number(kpi.target),
      });
      working.assignments.push(assignment);
      return assignment;
    });
  },
  snapshot() {
    loadLibrary();
    return clone(records);
  },

  async list(collection, filters = {}) {
    return clone(
      records[collection].filter((record) =>
        Object.entries(filters).every(([key, value]) => value === undefined || value === '' || record[key] === value),
      ),
    );
  },

  changeCycle(user, action, input, reason, override) {
    loadCycles();
    const working = { cycles: clone(records.cycles), auditHistory: clone(records.auditHistory) };
    const result = applyCycle(working, user, action, input, reason, override);
    if (typeof window !== 'undefined') window.localStorage.setItem(cycleStorageKey, JSON.stringify(working));
    Object.assign(records, working);
    return result;
  },

  async getCycle(id) {
    return clone(findById('cycles', id));
  },

  async getKpi(id, version) {
    loadLibrary();
    if (version != null) return clone(records.kpiPublications.find((k) => k.id === id && k.version === version) || null);
    const versions = records.kpis.filter((k) => k.id === id);
    return clone(versions.find((k) => k.status === 'ACTIVE') || versions.at(-1) || null);
  },

  async getEmployeeScorecard(employeeId, cycleId) {
    const scorecard = getScorecard(employeeId, cycleId);
    if (!scorecard) return null;
    return clone({
      ...scorecard,
      assignments: records.assignments
        .filter((assignment) => scorecard.assignmentIds.includes(assignment.id))
        .map((assignment) => ({
          ...assignment,
          kpi:
            records.kpiPublications.find(
              (k) => k.id === assignment.kpiDefinitionId && k.version === (assignment.kpiVersion || 1),
            ) || null,
          achievements: records.achievements.filter((achievement) => achievement.assignmentId === assignment.id),
        })),
    });
  },

  async getAppraisal(id) {
    const appraisal = findById('appraisals', id);
    if (!appraisal) return null;
    return clone({
      ...appraisal,
      scorecard: getScorecard(appraisal.employeeId, appraisal.cycleId),
      cycle: findById('cycles', appraisal.cycleId),
    });
  },

  async addAchievement(value) {
    const achievement = createAchievement({ ...value, id: value.id || `achievement-${Date.now()}` });
    records.achievements.push(achievement);
    return clone(achievement);
  },

  async attachEvidence(value) {
    const evidence = createEvidence({ ...value, id: value.id || `evidence-${Date.now()}` });
    records.evidence.push(evidence);
    return clone(evidence);
  },

  async saveAppraisal(value) {
    const existing = value.id ? findById('appraisals', value.id) : null;
    if (existing) Object.assign(existing, value, { version: existing.version + 1 });
    else records.appraisals.push(createAppraisal({ ...value, id: `appraisal-${Date.now()}` }));
    return clone(existing || records.appraisals.at(-1));
  },
};

export { initialData };
