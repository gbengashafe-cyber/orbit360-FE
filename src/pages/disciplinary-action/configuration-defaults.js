export const categories = {
  'Fraud and Financial Misconduct': ['Unauthorised payment', 'Expense claim'],
  'Negligence of Duty': ['Missed control', 'Failure to escalate'],
  Insubordination: ['Refusal of instruction', 'Disruptive conduct'],
  Absenteeism: ['Unexplained absence', 'Repeated lateness'],
  'Harassment and Workplace Misconduct': ['Bullying', 'Harassment'],
  'Breach of Company Policy': ['Process deviation', 'Unauthorised activity'],
  'Conflict of Interest': ['Undisclosed relationship', 'Outside employment'],
  'Confidentiality Breach': ['Unauthorised disclosure', 'Record handling'],
  Theft: ['Company property', 'Personal property'],
  'Falsification of Records': ['Altered document', 'False declaration'],
  'Health and Safety Violation': ['Unsafe practice', 'Incident reporting'],
  'Poor Professional Conduct': ['Client interaction', 'Workplace behaviour'],
  Others: ['Other alleged misconduct'],
};
const warning = ['Warning Effective Date', 'Warning Expiry Date', 'Expected Corrective Action'];
const separation = ['Proposed Effective Date', 'Implementation Instructions', 'Relevant Policy Reference'];
export const decisionDescriptions = {
  Exonerated: ['Allegation Not Established', 'Insufficient Evidence', 'No Misconduct Established'],
  'Verbal Warning': ['First-Time Minor Misconduct', 'Verbal Caution'],
  'Written Warning': ['Violation of Company Policy', 'Negligence of Duty', 'Inappropriate Conduct'],
  'Final Written Warning': ['Repeated Misconduct', 'Serious Policy Violation', 'Final Disciplinary Caution'],
  Reprimand: ['Formal Reprimand', 'Breach of Professional Standards'],
  Suspension: ['Suspension With Pay', 'Suspension Without Pay, Where Permitted'],
  Demotion: ['Reduction in Grade', 'Reduction in Designation'],
  Restitution: ['Full Restitution', 'Partial Restitution', 'Approved Repayment Arrangement'],
  'Mandatory Training': ['Compliance Training', 'Corrective Training', 'Professional Conduct Training', 'Counselling'],
  Termination: ['Termination of Employment'],
  Dismissal: ['Dismissal for Established Gross Misconduct'],
  'Further Investigation': ['Additional Evidence Required', 'Further Witness Interviews', 'Unresolved Investigation Findings'],
  Others: [],
};
export const decisionFields = {
  Suspension: ['Suspension Start Date', 'Suspension End Date', 'Duration in Days', 'Pay Status', 'Resumption Date'],
  Demotion: ['Current Grade', 'Proposed Grade', 'Current Designation', 'Proposed Designation', 'Proposed Effective Date'],
  Restitution: [
    'Confirmed Loss Amount',
    'Approved Restitution Amount',
    'Currency',
    'Proposed Repayment Method',
    'Proposed Repayment Schedule',
  ],
  'Mandatory Training': ['Training Title', 'Training Objective', 'Completion Deadline', 'Responsible Department'],
  'Written Warning': warning,
  'Final Written Warning': warning,
  Termination: separation,
  Dismissal: separation,
  'Further Investigation': ['Outstanding Investigation Requirements', 'Responsible Officer', 'Proposed Completion Date'],
};
