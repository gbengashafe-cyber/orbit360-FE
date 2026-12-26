// Labels for training request values. The API stores the keys; screens show the labels.
export const TRAINING_TYPE_LABELS = {
  'TECHNICAL SKILLS': 'Technical skills',
  'SOFT SKILLS': 'Soft skills',
  LEADERSHIP: 'Leadership',
  COMPLIANCE: 'Compliance',
  CERTIFICATION: 'Certification',
  'PROFESSIONAL DEVELOPMENT': 'Professional development',
  OTHER: 'Other',
};

export const DELIVERY_METHOD_LABELS = { ONLINE: 'Online', IN_PERSON: 'In person', HYBRID: 'Hybrid' };

export const TIMEFRAME_LABELS = {
  immediate: 'Immediately',
  within_month: 'Within 1 month',
  within_quarter: 'Within 3 months',
  within_6_months: 'Within 6 months',
};

export const PRIORITY_LABELS = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', CRITICAL: 'Critical' };

export const SCOPE_LABELS = { SELF: 'Myself', TEAM: 'My team' };

// The same scopes as HR reads them.
export const REVIEW_SCOPE_LABELS = { SELF: 'Self', TEAM: 'Team' };
