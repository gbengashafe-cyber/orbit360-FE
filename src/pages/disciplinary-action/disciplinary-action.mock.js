import {names,notificationsFor} from './configuration.js';
export const MOCK_DISCIPLINARY_CASES = [
  {
    id: 1,
    reference: 'DA-2026-0018',
    employeeName: 'Chidinma Okafor',
    employeeId: 'EMP-1048',
    department: 'Finance',
    branch: 'Lagos Head Office',
    category: 'Financial Control Breach',
    initiatedBy: 'Adaeze Bello',
    initiatedByEmail: 'internal.control@example.com',
    initiatedByRole: 'internal-control',
    sharedWith: ['internal.audit@example.com'],
    dateSubmitted: '2026-11-24',
    status: 'PENDING_HR_APPROVAL',
    assignedHrOfficer: 'Ibrahim Musa',
    assignedHrOfficerEmail: 'test-hr@gmail.com',
    hearingDate: '2026-12-03',
    hearingTime: '10:00',
    venue: 'Committee Room A',
    hearingStatus: 'Scheduled',
    overdue: false,
    outcome: null,
  },
  {
    id: 2,
    reference: 'DA-2026-0017',
    employeeName: 'Tunde Adebayo',
    employeeId: 'EMP-1012',
    department: 'Operations',
    branch: 'Lagos Head Office',
    category: 'Attendance and Conduct',
    initiatedBy: 'Kelechi Nwosu',
    initiatedByEmail: 'internal.audit@example.com',
    initiatedByRole: 'internal-audit',
    sharedWith: ['internal.control@example.com'],
    dateSubmitted: '2026-11-20',
    status: 'UNDER_INVESTIGATION',
    assignedHrOfficer: 'Ibrahim Musa',
    assignedHrOfficerEmail: 'test-hr@gmail.com',
    hearingDate: null,
    hearingTime: null,
    venue: null,
    hearingStatus: null,
    overdue: true,
    outcome: null,
  },
  {
    id: 3,
    reference: 'DA-2026-0016',
    employeeName: 'Mariam Yusuf',
    employeeId: 'EMP-1104',
    department: 'Human Resources',
    branch: 'Lagos Head Office',
    category: 'Policy Non-compliance',
    initiatedBy: 'Ibrahim Musa',
    initiatedByEmail: 'test-hr@gmail.com',
    initiatedByRole: 'hr-officer',
    sharedWith: [],
    dateSubmitted: '2026-11-18',
    status: 'RETURNED_FOR_EDIT',
    assignedHrOfficer: 'Ibrahim Musa',
    assignedHrOfficerEmail: 'test-hr@gmail.com',
    hearingDate: null,
    hearingTime: null,
    venue: null,
    hearingStatus: null,
    overdue: false,
    outcome: null,
  },
  {
    id: 4,
    reference: 'DA-2026-0015',
    employeeName: 'Oluwaseun Adeyemi',
    employeeId: 'EMP-0987',
    department: 'Technology',
    branch: 'Abuja Branch',
    category: 'Confidentiality Breach',
    initiatedBy: 'Ibrahim Musa',
    initiatedByEmail: 'test-hr@gmail.com',
    initiatedByRole: 'hr-officer',
    sharedWith: [],
    dateSubmitted: '2026-11-15',
    status: 'APPROVED',
    assignedHrOfficer: 'Ibrahim Musa',
    assignedHrOfficerEmail: 'test-hr@gmail.com',
    hearingDate: '2026-11-28',
    hearingTime: '14:00',
    venue: 'Abuja Conference Room',
    hearingStatus: 'Completed',
    overdue: false,
    outcome: 'Written warning',
  },
  {
    id: 5,
    reference: 'DA-2026-0014',
    employeeName: 'Emeka Eze',
    employeeId: 'EMP-1062',
    department: 'Sales',
    branch: 'Port Harcourt Branch',
    category: 'Workplace Conduct',
    initiatedBy: 'Ibrahim Musa',
    initiatedByEmail: 'test-hr@gmail.com',
    initiatedByRole: 'hr-officer',
    sharedWith: [],
    dateSubmitted: '2026-11-12',
    status: 'DECLINED',
    assignedHrOfficer: 'Ibrahim Musa',
    assignedHrOfficerEmail: 'test-hr@gmail.com',
    hearingDate: '2026-11-25',
    hearingTime: '09:30',
    venue: 'Committee Room B',
    hearingStatus: 'Completed',
    overdue: false,
    outcome: 'No case to answer',
  },
  {
    id: 6,
    reference: 'DA-2026-0013',
    employeeName: 'Fatima Sule',
    employeeId: 'EMP-0914',
    department: 'Procurement',
    branch: 'Lagos Head Office',
    category: 'Conflict of Interest',
    initiatedBy: 'Adaeze Bello',
    initiatedByEmail: 'internal.control@example.com',
    initiatedByRole: 'internal-control',
    sharedWith: [],
    dateSubmitted: '2026-11-08',
    status: 'CLOSED',
    assignedHrOfficer: 'Ibrahim Musa',
    assignedHrOfficerEmail: 'test-hr@gmail.com',
    hearingDate: '2026-11-21',
    hearingTime: '11:00',
    venue: 'Committee Room A',
    hearingStatus: 'Completed',
    overdue: false,
    outcome: 'Final written warning',
  },
  {
    id: 7,
    reference: 'DA-2026-0012',
    employeeName: 'Babatunde Ajayi',
    employeeId: 'EMP-1003',
    department: 'Operations',
    branch: 'Abuja Branch',
    category: 'Attendance and Conduct',
    initiatedBy: 'Kelechi Nwosu',
    initiatedByEmail: 'internal.audit@example.com',
    initiatedByRole: 'internal-audit',
    sharedWith: [],
    dateSubmitted: '2026-11-05',
    status: 'SUBMITTED',
    assignedHrOfficer: 'Ibrahim Musa',
    assignedHrOfficerEmail: 'test-hr@gmail.com',
    hearingDate: null,
    hearingTime: null,
    venue: null,
    hearingStatus: null,
    overdue: false,
    outcome: null,
  },
  {
    id: 8,
    reference: 'DA-2026-0011',
    employeeName: 'Grace Nnamani',
    employeeId: 'EMP-0876',
    department: 'Customer Experience',
    branch: 'Lagos Head Office',
    category: 'Service Misconduct',
    initiatedBy: 'Ibrahim Musa',
    initiatedByEmail: 'test-hr@gmail.com',
    initiatedByRole: 'hr-officer',
    sharedWith: [],
    dateSubmitted: '2026-10-29',
    status: 'APPROVED',
    assignedHrOfficer: 'Ibrahim Musa',
    assignedHrOfficerEmail: 'test-hr@gmail.com',
    hearingDate: '2026-11-18',
    hearingTime: '13:00',
    venue: 'Committee Room A',
    hearingStatus: 'Completed',
    overdue: false,
    outcome: 'Counselling and monitoring',
  },
  {
    id: 9,
    reference: 'DA-2026-0010',
    employeeName: 'Samuel Okoye',
    employeeId: 'EMP-0933',
    department: 'Technology',
    branch: 'Lagos Head Office',
    category: 'Information Security',
    initiatedBy: 'Adaeze Bello',
    initiatedByEmail: 'internal.control@example.com',
    initiatedByRole: 'internal-control',
    sharedWith: [],
    dateSubmitted: '2026-10-18',
    status: 'UNDER_INVESTIGATION',
    assignedHrOfficer: 'Ibrahim Musa',
    assignedHrOfficerEmail: 'test-hr@gmail.com',
    hearingDate: '2026-12-08',
    hearingTime: '15:00',
    venue: 'Committee Room B',
    hearingStatus: 'Scheduled',
    overdue: false,
    outcome: null,
  },
  {
    id: 10,
    reference: 'DA-2026-0009',
    employeeName: 'Ngozi Chukwu',
    employeeId: 'EMP-0822',
    department: 'Finance',
    branch: 'Port Harcourt Branch',
    category: 'Financial Control Breach',
    initiatedBy: 'Ibrahim Musa',
    initiatedByEmail: 'test-hr@gmail.com',
    initiatedByRole: 'hr-officer',
    sharedWith: [],
    dateSubmitted: '2026-10-10',
    status: 'CLOSED',
    assignedHrOfficer: 'Ibrahim Musa',
    assignedHrOfficerEmail: 'test-hr@gmail.com',
    hearingDate: '2026-10-30',
    hearingTime: '10:30',
    venue: 'Committee Room A',
    hearingStatus: 'Completed',
    overdue: false,
    outcome: 'Final written warning',
  },
];

const incidentExamples = [
  ['Payment released before reconciliation','Major Misconduct'],
  ['Repeated absence from rostered shifts','Minor Misconduct'],
  ['Incomplete personnel file review','To Be Determined'],
  ['Customer records sent to an unintended recipient','Major Misconduct'],
  ['Conduct during a client meeting','To Be Determined'],
  ['Undeclared relationship with a supplier','Major Misconduct'],
  ['Missed branch opening shift','Minor Misconduct'],
  ['Escalated customer service complaint','Minor Misconduct'],
  ['Shared credentials on a support terminal','Major Misconduct'],
  ['Missing cash reconciliation documentation','To Be Determined'],
];
MOCK_DISCIPLINARY_CASES.forEach((record,index) => {
  const [title,severity] = incidentExamples[index];
  record.form = {created:record.dateSubmitted,'Incident Title':title,'Severity Level':severity};
  if (record.hearingStatus === 'Scheduled' && record.status === 'UNDER_INVESTIGATION') record.status = 'DC_SCHEDULED';
  if (record.status === 'PENDING_HR_APPROVAL') {
    record.hearingStatus = 'Completed';
    record.hearingDate = '2026-11-26';
  }
  record.updatedAt = record.hearingStatus === 'Completed' ? record.hearingDate : record.dateSubmitted;
});

MOCK_DISCIPLINARY_CASES.push({
  ...MOCK_DISCIPLINARY_CASES[6], id:11, reference:'DA-2026-0019',
  form:{...MOCK_DISCIPLINARY_CASES[6].form,'Incident Title':'Unexplained absence from afternoon shift'},
  assignedHrOfficer:'', assignedHrOfficerEmail:'',
});

export const getMockViewerEmail = (user, role) => {
  const email = user?.email?.toLowerCase();
  if (email) return email;
  return {
    'internal-control': 'internal.control@example.com',
    'internal-audit': 'internal.audit@example.com',
    'hr-officer': 'test-hr@gmail.com',
    'hr-manager': 'test-hr-manager@gmail.com',
  }[role];
};

export const getRoleScopedCases = (user, role) => {
  const records = allCases().filter(item => item.status !== 'DRAFT');
  const viewerEmail = getMockViewerEmail(user, role);
  if (!role) return [];

  if (role === 'internal-control' || role === 'internal-audit') {
    return records.filter(
      (item) => item.initiatedByEmail === viewerEmail || item.sharedWith.includes(viewerEmail),
    ).map(initiatorView);
  }

  if (role === 'hr-officer') {
    return records.filter((item) => item.assignedHrOfficerEmail === viewerEmail || item.initiatedByEmail === viewerEmail || (!item.assignedHrOfficerEmail && mayAssign(user))).map(item => item.assignedHrOfficerEmail === viewerEmail ? item : initiatorView(item));
  }

  if (role === 'hr-manager') {
    return records.filter((item) => approvalBranches.includes(item.branch));
  }

  return [];
};

const storageKey = 'orbit360.disciplinary.mock.v1';
export const readLocalCases = () => JSON.parse(sessionStorage.getItem(storageKey) || '[]');

export function getInitiatedCases(email) {
  if (!email) return [];
  return allCases().filter(c => c.initiatedByEmail === email.toLowerCase()).map(initiatorView);
}

function initiatorView(record) {
  const view = {...record};
  delete view.events;
  delete view.hearings;
  delete view.decision;
  delete view.findings;
  delete view.investigation;
  delete view.dcDecisions;
  delete view.submittedReports;
  delete view.implementationActions;
  delete view.closure;
  delete view.approvalHistory;
  delete view.approvedOutcomes;
  delete view.reportDraft;
  delete view.approvalTasks;
  delete view.reportNotifications;
  return view;
}

function allCases() {
  const local = readLocalCases();
  const ids = new Set(local.map(c => c.id));
  return [...local, ...MOCK_DISCIPLINARY_CASES.filter(c => !ids.has(c.id))];
}

export const mayAssign = user => user?.permissions?.includes('ASSIGN_DISCIPLINARY_CASES');
export const officers = {'test-hr@gmail.com':'Ibrahim Musa','hr.operations@example.com':'Dara Lawal'};
export const managementCases = (user, role) => {
  if (!user?.email || !['hr-officer','hr-manager'].includes(role)) return [];
  return getRoleScopedCases(user,role).filter(c => role === 'hr-manager' ||
    c.assignedHrOfficerEmail === user.email.toLowerCase() || (!c.assignedHrOfficerEmail && mayAssign(user))).map(c=>{
    if(role!=='hr-manager' || !c.investigation || ['PENDING_HR_APPROVAL','RESUBMITTED'].includes(c.status)) return c;
    const view={...c};
    delete view.investigation;
    delete view.dcDecisions;
    delete view.findings;
    return view;
  });
};

const active = ['SUBMITTED','UNDER_REVIEW','UNDER_INVESTIGATION','DC_SCHEDULED','AWAITING_REPORT','RETURNED_FOR_EDIT'];
const rules = {
  'Accept Case for Review': [['SUBMITTED'],'UNDER_REVIEW','HR review'],
  'Begin Investigation': [['UNDER_REVIEW'],'UNDER_INVESTIGATION','Investigation started'],
  'Request Additional Information': [['UNDER_REVIEW','UNDER_INVESTIGATION','RETURNED_FOR_EDIT'],null,'Additional information requested'],
  'Record Investigation Findings': [['UNDER_INVESTIGATION','DC_SCHEDULED','AWAITING_REPORT','RETURNED_FOR_EDIT'],null,'Investigation findings recorded'],
  'Schedule DC Hearing': [['UNDER_INVESTIGATION'],'DC_SCHEDULED','DC hearing scheduled'],
  'Complete DC Hearing': [['DC_SCHEDULED'],'AWAITING_REPORT','DC hearing completed'],
  'Record DC Decisions': [['AWAITING_REPORT','RETURNED_FOR_EDIT'],null,'DC decision recorded'],
  'Submit Report for Approval': [['AWAITING_REPORT','RETURNED_FOR_EDIT'],'PENDING_HR_APPROVAL','Report submitted'],
  'Add Investigation Note': [['UNDER_INVESTIGATION','RETURNED_FOR_EDIT'],null,'Investigation note added'],
  'Add Supplementary Evidence': [active,null,'Evidence added'],
  'Add Internal HR Note': [active,null,'Internal HR note added'],
};
export function allowedActions(c,user,role) {
  if (role !== 'hr-officer' || !user?.email || !active.includes(c.status)) return [];
  const own = c.assignedHrOfficerEmail === user.email.toLowerCase();
  const result = own ? Object.keys(rules).filter(k => rules[k][0].includes(c.status)) : [];
  if (!c.findings || !c.decision || !c.dcDecisions?.ready) {
    const index = result.indexOf('Submit Report for Approval');
    if (index >= 0) result.splice(index,1);
  }
  if ((own || !c.assignedHrOfficerEmail) && mayAssign(user)) result.push('Assign HR Officer');
  return result;
}

export function timeline(c) {
  if (c.events) return c.events;
  const events = [{label:'Case created',date:c.form?.created || c.dateSubmitted},{label:'Case submitted',date:c.dateSubmitted}];
  if (c.status !== 'SUBMITTED') events.push({label:'HR review',date:c.dateSubmitted});
  if (c.status !== 'SUBMITTED' && c.status !== 'UNDER_REVIEW') events.push({label:'Investigation started',date:c.dateSubmitted});
  if (c.hearingDate) events.push({label:'DC hearing scheduled',date:c.dateSubmitted});
  if (c.hearingStatus === 'Completed') events.push({label:'DC hearing completed',date:c.hearingDate});
  const last = c.updatedAt || c.dateSubmitted;
  if (['PENDING_HR_APPROVAL','RETURNED_FOR_EDIT','APPROVED','DECLINED','CLOSED'].includes(c.status)) events.push({label:'Report submitted',date:last});
  if (c.status === 'RETURNED_FOR_EDIT') events.push({label:'Report returned',date:last});
  if (['CLOSED','APPROVED','DECLINED'].includes(c.status)) events.push({label:c.status === 'DECLINED'?'Report declined':'Report approved',date:last});
  if (c.status === 'CLOSED') events.push({label:'Case closed',date:last});
  return events;
}
export function applyCaseAction(user,role,id,action,input={}) {
  if(action==='Record DC Decisions') throw new Error('Use the committee decision form.');
  if (action === 'Record Investigation Findings') throw new Error('Use the investigation report to record findings.');
  if (['Schedule DC Hearing','Complete DC Hearing'].includes(action)) throw new Error('Use DC Hearing Management to update the hearing record.');
  const c = managementCases(user,role).find(item => item.id === id);
  if (!c || !allowedActions(c,user,role).includes(action)) throw new Error('This action is unavailable for this case.');
  if(action==='Submit Report for Approval') return persistCommitteeReport(user,role,id,input,true);
  const updated = {...c};
  const date = new Date().toISOString();
  const author = [user.firstName,user.lastName].filter(Boolean).join(' ') || user.email;
  const description = input.description?.trim();
  let label = rules[action]?.[2] || 'HR officer assigned';
  if (action === 'Assign HR Officer') {
    if (!Object.hasOwn(officers,input.officer)) throw new Error('Select an HR Officer.');
    updated.assignedHrOfficerEmail = input.officer; updated.assignedHrOfficer = officers[input.officer];
  } else {
    updated.status = rules[action][1] || c.status;
    if (action === 'Submit Report for Approval' && c.status === 'RETURNED_FOR_EDIT') label = 'Report resubmitted';
    else if (['Request Additional Information','Record Investigation Findings','Record DC Decisions','Add Investigation Note','Add Internal HR Note'].includes(action) && !description) throw new Error('Enter a description.');
    if (action === 'Record Investigation Findings') updated.findings = description;
    if (action === 'Record DC Decisions') updated.decision = description;
    if (action === 'Add Supplementary Evidence' && !input.attachment) throw new Error('Select a file.');
    if (input.attachment?.size > 50*1024*1024) throw new Error('Choose a file of up to 50 MiB.');
  }
  updated.updatedAt = date;
  updated.events = [...timeline(c),{label,date,author,description,attachment:input.attachment}];
  sessionStorage.setItem(storageKey,JSON.stringify([updated,...readLocalCases().filter(r => r.id !== id)]));
  return updated;
}

export const committeeRoles = ['Chairperson','Secretary','Committee Member','Observer'];
export const hearingActions = {
  Draft:['Save Draft','Schedule Hearing','Cancel Hearing'],
  Scheduled:['Reschedule Hearing','Record Proceedings','Cancel Hearing'],
  Rescheduled:['Reschedule Hearing','Record Proceedings','Cancel Hearing'],
  'In Progress':['Record Proceedings','Adjourn Hearing','Mark Hearing Completed','Cancel Hearing'],
  Adjourned:['Reschedule Hearing','Cancel Hearing'],
  Completed:[], Cancelled:[],
};
const hearingStates = {'Save Draft':'Draft','Schedule Hearing':'Scheduled','Reschedule Hearing':'Rescheduled','Record Proceedings':'In Progress','Adjourn Hearing':'Adjourned','Mark Hearing Completed':'Completed','Cancel Hearing':'Cancelled'};
export const hearingsOf = c => c.hearings ?? (c.hearingDate ? [{
  reference:'DC-'+c.reference+'-01', date:c.hearingDate,time:c.hearingTime,venue:c.venue,status:c.hearingStatus || 'Scheduled',type:'Physical',members:[],version:0
}] : []);
export const canStartSession = c => ['UNDER_INVESTIGATION','AWAITING_REPORT','RETURNED_FOR_EDIT'].includes(c.status) && hearingsOf(c).every(h=>['Completed','Cancelled'].includes(h.status));
export function saveHearing(user,role,caseId,form,action) {
  const c=managementCases(user,role).find(r=>r.id===caseId);
  if(role!=='hr-officer'||!c||c.assignedHrOfficerEmail!==user.email.toLowerCase()) throw new Error('An assigned HR Officer is required.');
  const sessions=hearingsOf(c), old=sessions.find(h=>h.reference===form.reference);
  if ((!old && (form.reference || !canStartSession(c))) || (old && old.version!==form.version)) throw new Error('Reopen the hearing to load its latest version.');
  const status=old?.status || 'Draft';
  const issuing=action==='Issue Notice', delivery=action==='Update Delivery';
  if (issuing || delivery) {
    if (!['Scheduled','Rescheduled'].includes(status) || (delivery && !old?.notice) || (issuing && old?.notice)) throw new Error('Notice action unavailable.');
  } else if (!hearingActions[status]?.includes(action)) throw new Error('Action unavailable at this stage.');
  const date=new Date().toISOString(), reason=form.reason?.trim();
  if (['Cancel Hearing','Adjourn Hearing','Reschedule Hearing'].includes(action) && !reason) throw new Error('Enter a reason for this change.');
  const h={...old,reference:old?.reference || 'DC-'+c.reference+'-'+String(sessions.length+1).padStart(2,'0'),status:hearingStates[action] || status,version:(old?.version || 0)+1};
  if (['Save Draft','Schedule Hearing','Reschedule Hearing'].includes(action)) {
    for(const k of ['date','time','venue','duration','type','link','purpose','instructions','additional','members','response','noticeExtra','allegations']) h[k]=form[k];
    const members=h.members || [];
    if(new Set(members.map(m=>m.employeeId)).size!==members.length || members.some(m=>!names('Committee Roles').includes(m.role)||!mockEmployees.some(e=>e.employeeId===m.employeeId))) throw new Error('Select distinct employees and valid committee roles.');
    if(action!=='Save Draft'){
      if(!h.date||!h.time||!h.venue?.trim()||!(Number(h.duration)>0)||!h.purpose?.trim()||!['Physical','Virtual','Hybrid'].includes(h.type)) throw new Error('Enter the hearing date, time, duration, venue, type and purpose.');
      if(h.type!=='Physical' && !/^https?:\/\/[^\s/]+/i.test(h.link||'')) throw new Error('Enter a valid virtual meeting link.');
      if(['Chairperson','Secretary'].some(r=>members.filter(m=>m.role===r).length!==1)) throw new Error('Select one chairperson and one secretary.');
      if(action==='Reschedule Hearing' && old.date===h.date && old.time===h.time) throw new Error('Choose a new hearing date or time.');
      h.notice=null;
    }
  }
  if (issuing) {
    if(!form.response?.trim() || !form.allegations?.trim() || !form.instructions?.trim()) throw new Error('Complete the allegations, employee instructions and opportunity to respond.');
    h.notice={employee:c.employeeName,caseReference:c.reference,date:h.date,time:h.time,venue:h.venue,allegations:form.allegations,instructions:form.instructions,response:form.response,additional:form.noticeExtra,issued:date,delivery:'Issued'};
    Object.assign(h,{allegations:form.allegations,instructions:form.instructions,response:form.response,noticeExtra:form.noticeExtra});
  }
  if(delivery){
    if(!['Delivered','Acknowledged','Delivery failed'].includes(form.delivery)) throw new Error('Choose a delivery status.');
    h.notice={...old.notice,delivery:form.delivery,deliveryUpdated:date};
  }
  if(['Record Proceedings','Adjourn Hearing','Mark Hearing Completed'].includes(action)){
    for(const k of ['actual','attendance','employeeAttendance','committeeAttendance','proceedings','minutes','attachments','nextDate']) h[k]=form[k];
    if(!h.actual||!h.proceedings?.trim()) throw new Error('Enter the actual hearing date and proceedings.');
    if(action==='Mark Hearing Completed' && (!h.minutes?.trim()||!h.employeeAttendance||!h.attendance?.trim()||!h.committeeAttendance?.trim())) throw new Error('Complete attendance and hearing minutes before closing this session.');
    if(action==='Adjourn Hearing' && (!h.nextDate || h.nextDate<h.actual)) throw new Error('Choose the next hearing date on or after the actual hearing.');
  }
  const updated={...c,updatedAt:date,hearings:[...sessions.filter(s=>s.reference!==h.reference),h]};
  h.priorCaseStatus=old?.priorCaseStatus || (c.status==='DC_SCHEDULED'?'UNDER_INVESTIGATION':c.status);
  if(h.status!=='Draft') Object.assign(updated,{hearingDate:h.date,hearingTime:h.time,venue:h.venue,hearingStatus:h.status,status:h.status==='Completed'?'AWAITING_REPORT':h.status==='Cancelled'?h.priorCaseStatus:'DC_SCHEDULED'});
  if (c.status==='RETURNED_FOR_EDIT') updated.status=c.status;
  updated.events=[...timeline(c),{date,author:user.email,label:'DC hearing · '+action,description:[h.reference,h.status,h.date,h.time,h.venue,reason,h.notice?.delivery].filter(Boolean).join(' · '),hearingSnapshot:h}];
  sessionStorage.setItem(storageKey,JSON.stringify([updated,...readLocalCases().filter(r=>r.id!==caseId)]));
  return h;
}

export const findingOutcomes=['Substantiated','Partially Substantiated','Not Substantiated','Inconclusive'];
export const investigationStages=['UNDER_INVESTIGATION','DC_SCHEDULED','AWAITING_REPORT','RETURNED_FOR_EDIT'];
export const requiredInvestigationFields=['Investigation Start Date','Investigation Completion Date','Lead Investigator','Investigation Scope','Investigation Methodology','Investigation Summary','Employee notified','Employee attended hearing','Opportunity to respond','Financial loss established','Overall Committee Findings','Overall Finding Outcome','Committee Conclusion','Basis for Conclusion'];
export function investigationErrors(report) {
  const missing=requiredInvestigationFields.filter(k=>!String(report[k]??'').trim());
  if(report['Investigation Completion Date']<report['Investigation Start Date']) missing.push('Completion date must follow the start date');
  if(report['Employee notified']==='Yes'&&!report['Date of Notification']) missing.push('Date of Notification');
  if(report['Opportunity to respond']==='No'&&!report['Explanation for lack of opportunity']?.trim()) missing.push('Explanation for lack of opportunity');
  if(!findingOutcomes.includes(report['Overall Finding Outcome'])) missing.push('Select an overall finding outcome');
  if(!report.allegations?.length) missing.push('At least one allegation finding');
  for(const [i,a] of (report.allegations||[]).entries()){
    if(!a['Allegation Description']?.trim()||!a['Investigation Findings']?.trim()||!findingOutcomes.includes(a['Finding Outcome'])||!a['Justification for Finding']?.trim()) missing.push('Allegation '+(i+1)+' requires a description, findings, outcome and justification');
  }
  if(report.breaches?.some(b=>!b['Policy Name']?.trim() || !report.allegations.some(a=>a.reference===b['Supporting Finding Reference'] && ['Substantiated','Partially Substantiated'].includes(a['Finding Outcome'])))) missing.push('Each breach requires a policy name and a substantiated or partially substantiated finding');
  if(report['Financial loss established']==='Yes' && (!report.Currency?.trim() || !report['Basis of Financial Assessment']?.trim() || !(Number(report['Confirmed Financial Loss'])>0) || ['Confirmed Financial Exposure','Amount Recovered'].some(k=>Number(report[k])<0))) missing.push('Complete the confirmed loss, currency and assessment basis and use non-negative amounts');
  return missing;
}
export function saveInvestigation(user,role,id,report,ready){
  const c=managementCases(user,role).find(r=>r.id===id);
  if(role!=='hr-officer'||!c||c.assignedHrOfficerEmail!==user.email.toLowerCase()||!investigationStages.includes(c.status)) throw new Error('This case is unavailable for investigation editing.');
  if((report.version||0)!==(c.investigation?.version||0)) throw new Error('Reopen this case to load the latest report.');
  const errors=ready?investigationErrors(report):[];
  if(errors.length) throw new Error(errors.join(' · '));
  const investigation={...report,version:(report.version||0)+1,ready,flagged:report['Opportunity to respond']==='No'};
  const updatedAt=new Date().toISOString();
  const updated={...c,investigation,updatedAt,findings:ready?report['Investigation Summary']:null,decision:null,events:[...timeline(c),{label:ready?'Investigation prepared for DC decisions':'Investigation draft saved',date:updatedAt,author:user.email}]};
  sessionStorage.setItem(storageKey,JSON.stringify([updated,...readLocalCases().filter(r=>r.id!==id)]));
  return investigation;
}
export function employeeHistory(c){
  return allCases().filter(r=>r.id!==c.id && r.employeeId===c.employeeId && ['CLOSED','APPROVED','PENDING_IMPLEMENTATION'].includes(r.status) && (r.updatedAt||r.dateSubmitted).slice(0,10)<c.dateSubmitted);
}

export function saveDecisions(user,role,candidate,rows,editor,ready){
  const c=managementCases(user,role).find(item=>item.id===candidate.id);
  if(role!=='hr-officer'||!c||c.assignedHrOfficerEmail!==user.email.toLowerCase()||!investigationStages.includes(c.status)||!c.investigation?.ready)throw new Error('Select an assigned case with a completed investigation.');
  if(c.investigation.version!==candidate.investigation.version || (c.dcDecisions?.version||0)!==(candidate.dcDecisions?.version||0))throw new Error('Reopen the case to load the latest report.');
  if(ready && (!rows.length||editor))throw new Error('Add all pending decisions before report review.');
  for(const row of rows){const error=decisionError(row,rows,c.investigation);if(error)throw new Error(error);}
  const updatedAt=new Date().toISOString();
  const dcDecisions={rows,editor,ready,version:(c.dcDecisions?.version||0)+1,investigationVersion:c.investigation.version};
  const updated={...c,dcDecisions,decision:ready?rows.map(r=>r.type).join(', '):null,updatedAt,events:[...timeline(c),{date:updatedAt,author:user.email,label:ready?'Committee decisions prepared for report review':'Committee decisions draft saved'}]};
  sessionStorage.setItem(storageKey,JSON.stringify([updated,...readLocalCases().filter(r=>r.id!==c.id)]));
  return updated;
}

export function changeOwnedDraft(id, email, action) {
  const records = readLocalCases();
  const draft = records.find(c => c.id === id && c.initiatedByEmail === email.toLowerCase() && c.status === 'DRAFT');
  if (!draft) throw new Error('This draft is no longer available.');
  if (action === 'delete') {
    sessionStorage.setItem(storageKey, JSON.stringify(records.filter(c => c.id !== id)));
  } else if (action === 'submit') {
    return saveLocalCase(draft.form, draft.actor, true);
  }
}

export function saveLocalCase(form, actor, submit) {
  const records = readLocalCases();
  const previous = records.find(item => item.id === form.id);
  if (submit) {
    const fields = ['Incident Date','Incident Location','category','subcategory','Severity Level','Incident Title','Detailed Incident Description'];
    if (form.category === 'Others') fields.push('other');
    if (!form.employee?.employeeId || fields.some(field => !String(form[field] ?? '').trim()) ||
        ['Estimated Financial Loss','Potential Financial Exposure'].some(field => Number(form[field]) < 0)) {
      throw new Error('Edit the draft and complete its required fields before submitting.');
    }
  }
  if (previous && (previous.status !== 'DRAFT' || previous.initiatedByEmail !== actor.email)) {
    throw new Error('This case cannot be edited.');
  }
  const record = {
    ...form, ...form.employee, initiatedBy: actor.name, initiatedByEmail: actor.email, actor,
    reference: previous?.reference || 'DA-' + form.id.toUpperCase(),
    category: form.category === 'Others' ? form.other : form.category,
    status: submit ? 'SUBMITTED' : 'DRAFT', sharedWith: [], form,
    updatedAt: new Date().toISOString(),
    history: [...(previous?.history || []), {label: submit ? 'Submitted' : 'Draft saved', date: new Date().toISOString()}],
    assignedHrOfficer: 'Ibrahim Musa', assignedHrOfficerEmail: 'test-hr@gmail.com',
    dateSubmitted: submit ? new Date().toISOString().slice(0, 10) : null,
    notification: submit ? 'New disciplinary case awaiting initial review' : null,
  };
  sessionStorage.setItem(storageKey, JSON.stringify([record, ...records.filter(item => item.id !== form.id)]));
  return record;
}

export const mockEmployees = MOCK_DISCIPLINARY_CASES.map(({ employeeId, employeeName, department, branch }, index) => ({
  employeeId, employeeName, department, branch,
  designation: department + ' Associate', grade: 'GL ' + (6 + index % 4),
  employmentStatus: 'Active', manager: ['Ife Bello', 'Dara Lawal'][index % 2],
  hired: '202' + index % 5 + '-04-12',
}));

import {decisionError} from './decision-config.js';

import { assembleReport, attestation, approvalBranches, managerEmail } from './committee-report.js';

export function reviewReport(c, createdAt) {
  return assembleReport(c, hearingsOf(c), investigationErrors(c.investigation || {}), c.reportDraft?.createdAt || createdAt);
}

export function persistCommitteeReport(user,role,id,input,submit=false) {
  const c = managementCases(user,role).find(item => item.id === id);
  const returned = c?.status === 'RETURNED_FOR_EDIT';
  if (role !== 'hr-officer' || !c || c.assignedHrOfficerEmail !== user.email.toLowerCase() ||
      !investigationStages.includes(c.status) || ((submit || !returned) && (!c.investigation?.ready || !c.dcDecisions?.ready ||
      c.dcDecisions.investigationVersion !== c.investigation.version))) throw new Error('Complete the investigation and decisions for an assigned, editable case.');
  if (input.reviewedVersion !== c.updatedAt) throw new Error('The case changed. Reopen the report before continuing.');
  const now = new Date(Math.max(Date.now(), (Date.parse(c.updatedAt) || 0) + 1)).toISOString();
  const report = reviewReport(c,input.createdAt || now);
  const correctionSummary = (input.correctionSummary ?? c.reportDraft?.correctionSummary ?? '').trim();
  const updated = {...c,updatedAt:now,reportDraft:{version:report.version,createdAt:report.createdAt,status:'Draft',correctionSummary}};
  if (submit && returned && !c.submittedReports?.length) throw new Error('The previous submitted version is unavailable for comparison.');
  if (submit && returned && !correctionSummary) throw new Error('Complete the Summary of Corrections Made before resubmitting.');
  if (submit) {
    if (!['AWAITING_REPORT','RETURNED_FOR_EDIT'].includes(c.status) || input.confirmed !== true ||
        investigationErrors(c.investigation).length || report.sections.some(s => s.issues.length)) throw new Error('Complete the checklist and confirm the report before submission.');
    if (!approvalBranches.includes(c.branch)) throw new Error('No mock HR Manager is assigned to this branch.');
    const task = {id:c.reference+'-v'+report.version,recipient:managerEmail,date:now,version:report.version,status:returned?'Resubmitted':'Pending Approval',resubmitted:returned};
    const label = c.status === 'RETURNED_FOR_EDIT' ? 'Report resubmitted' : 'Report submitted';
    Object.assign(updated,{
      status:returned?'RESUBMITTED':'PENDING_HR_APPROVAL',reportDraft:null,
      submittedReports:[...(c.submittedReports || []),{...report,originalSubmission:c.form,status:task.status,...(returned?{correctionSummary}:{}),submittedAt:now,submittedBy:user.email,attestation}],
      approvalTasks:[...(c.approvalTasks || []),task],
      reportNotifications:[...(c.reportNotifications || []),...notificationsFor('Report submitted',{taskId:task.id,recipient:task.recipient,date:now,message:returned?'Revised committee report resubmitted for review':'Committee report ready for review'})],
      events:[...timeline(c),{label,date:now,author:user.email,description:'Committee report version '+report.version}]
    });
  }
  sessionStorage.setItem(storageKey,JSON.stringify([updated,...readLocalCases().filter(item=>item.id!==id)]));
  return readLocalCases().find(item=>item.id===id);
}

import { canDecideDisciplinaryReport, getDisciplinaryRole } from './disciplinary-action.access.js';

export function reportDecisions(report) {
  return report.sections.find(s => s.title === 'DC Decisions and Descriptions')?.data || [];
}

export function managerApprovalQueue(user) {
  if (!user?.email || getDisciplinaryRole(user) !== 'hr-manager') return [];
  return managementCases(user,'hr-manager').flatMap(c => (c.approvalTasks || [])
    .filter(task => task.recipient === user.email.toLowerCase())
    .flatMap(task => {
      const report = c.submittedReports?.find(r => r.version === task.version);
      if (!report) return [];
      const reviewed = c.approvalHistory?.find(h => h.version === task.version);
      const end = reviewed ? Date.parse(reviewed.date) : Date.now();
      const days = Math.max(0, Math.floor((end - Date.parse(task.date)) / 86400000));
      return [{c,task,report,reviewed,days}];
    })).sort((a,b) => b.task.date.localeCompare(a.task.date));
}

export function decideReport(user,taskId,action,input={}) {
  if (!canDecideDisciplinaryReport(user)) throw new Error('HR Manager approval permission required.');
  const entry = managerApprovalQueue(user).find(row => row.task.id === taskId);
  if (!entry) throw new Error('This report is outside your approval queue.');
  const {c,task,report} = entry;
  if (report.submittedBy.toLowerCase() === user.email.toLowerCase()) throw new Error('A different manager must review your submission.');
  if (!['Pending Approval','Resubmitted'].includes(task.status) || !['PENDING_HR_APPROVAL','RESUBMITTED'].includes(c.status) || c.submittedReports.at(-1).version !== task.version)
    throw new Error('This report is no longer pending approval.');
  const statuses = {Approve:'Approved',Decline:'Declined','Return for Edit':'Returned for Edit'};
  if (!Object.hasOwn(statuses,action) || input.confirmed !== true) throw new Error('Confirm the approval decision.');
  const comment = input.comment?.trim() || '';
  const reason = input.reason?.trim() || '';
  const sections = [...new Set(input.sections || [])];
  if (action === 'Decline' && !reason) throw new Error('Enter a reason for declining.');
  if (action === 'Return for Edit' && (!reason || !sections.length || sections.some(title=>!report.sections.some(s=>s.title===title))))
    throw new Error('Select the sections requiring correction and enter correction instructions.');
  const now = new Date().toISOString(), status = statuses[action];
  const reviewer = [user.firstName,user.lastName].filter(Boolean).join(' ') || user.email;
  const review = {status,version:report.version,date:now,reviewer,email:user.email,comment,reason,sections};
  const decisions = reportDecisions(report);
  if (action === 'Approve' && !decisions.length) throw new Error('The submitted report has no committee decisions.');
  const label = {Approve:'Report approved',Decline:'Report declined','Return for Edit':'Report returned'}[action];
  const message = [label+' · version '+report.version,sections.join(', '),reason,comment].filter(Boolean).join(' — ');
  const updated = {...c,updatedAt:now,
    approvalTasks:c.approvalTasks.map(t=>t.id===task.id?{...t,status}:t),
    approvalHistory:[...(c.approvalHistory||[]),review],
    reportNotifications:[...(c.reportNotifications||[]),...notificationsFor('Manager decision',{taskId,recipient:c.assignedHrOfficerEmail,date:now,message})],
    events:[...timeline(c),{label,date:now,author:reviewer,description:message}]
  };
  if (action === 'Return for Edit') {
    updated.status='RETURNED_FOR_EDIT';
    updated.reportDraft={version:report.version+1,status:'Draft',createdAt:now};
  } else if (action === 'Decline') {
    updated.status='DECLINED';
  } else if (decisions.some(d=>d.final===false || d.type==='Further Investigation')) {
    updated.status='UNDER_INVESTIGATION';
    updated.investigation={...c.investigation,ready:false};
    updated.dcDecisions={...c.dcDecisions,ready:false};
    updated.findings=null;
    updated.decision=null;
  } else {
    const implementation=decisions.some(d=>d.implementation ?? d.type!=='Exonerated');
    updated.status=implementation?'PENDING_IMPLEMENTATION':'APPROVED';
    updated.outcome=decisions.map(d=>d.type).join(', ');
    updated.approvedOutcomes=[...(c.approvedOutcomes||[]),{employeeId:c.employeeId,caseReference:c.reference,version:report.version,date:now,decisions,implementation}];
  }
  sessionStorage.setItem(storageKey,JSON.stringify([updated,...readLocalCases().filter(item=>item.id!==c.id)]));
  return updated;
}

// Give the original fictional pending case a linked, reviewable submission.
function seedPendingSubmission(c) {
  const date = c.hearingDate + 'T15:00:00Z';
  const allegation = {'Allegation Description':c.form['Incident Title'],reference:'ALG-01','Established Facts':'Payment preceded reconciliation.',
    'Investigation Findings':'The recorded approvals confirm the processing sequence.','Finding Outcome':'Substantiated','Justification for Finding':'The transaction times match the signed review notes.'};
  c.investigation={ready:true,version:1,'Investigation Start Date':c.dateSubmitted,'Investigation Completion Date':c.hearingDate,
    'Lead Investigator':c.assignedHrOfficer,'Investigation Scope':'Review the payment authorisation sequence.',
    'Investigation Methodology':'Compared the register and approval timestamps.','Investigation Summary':allegation['Investigation Findings'],
    'Employee notified':'Yes','Date of Notification':c.dateSubmitted,'Employee attended hearing':'Yes','Opportunity to respond':'Yes',
    'Employee’s Verbal Defence':'The employee described a delayed reconciliation entry.','Financial loss established':'No',
    'Overall Committee Findings':allegation['Established Facts'],'Overall Finding Outcome':'Substantiated',
    'Committee Conclusion':'Record a written warning and review the approval procedure.','Basis for Conclusion':allegation['Justification for Finding'],allegations:[allegation]};
  const row={id:'DEC-01',type:'Written Warning',description:'Violation of Company Policy',fields:{'Warning Effective Date':'2026-12-01','Expected Corrective Action':'Complete reconciliation before release.'},scope:'ALG-01'};
  c.dcDecisions={rows:[row],ready:true,version:1,investigationVersion:1};
  c.decision=row.type;
  c.findings=c.investigation['Investigation Summary'];
  c.hearings=[{...hearingsOf(c)[0],actual:c.hearingDate,minutes:'The committee reviewed the payment register and heard the employee response.',proceedings:'Reviewed the release sequence.',
    members:mockEmployees.slice(2,4).map((employee,i)=>({...employee,role:i?'Secretary':'Chairperson'}))}];
  c.submittedReports=JSON.parse(JSON.stringify([{...reviewReport(c,date),originalSubmission:c.form,status:'Pending Approval',submittedAt:date,submittedBy:c.assignedHrOfficerEmail,attestation}]));
  c.approvalTasks=[{id:c.reference+'-v1',version:1,date,recipient:managerEmail,status:'Pending Approval'}];
}
MOCK_DISCIPLINARY_CASES.filter(c=>c.status==='PENDING_HR_APPROVAL').forEach(seedPendingSubmission);

// The fictional personnel-file case starts with one submitted version and an open correction request.
function seedReturnedReport(c) {
  const submittedAt='2026-11-23T14:00:00Z', returnedAt='2026-11-24T09:30:00Z';
  c.form={...c.form,'Detailed Incident Description':'A personnel file was signed off before the second review was recorded.',
    attachments:[{id:'EV-01',name:'file-review-checklist.pdf','Evidence Category':'Document'}]};
  c.hearings=[{reference:'DC-'+c.reference+'-01',date:'2026-11-23',time:'10:00',actual:'2026-11-23',status:'Completed',venue:'Committee Room B',
    members:mockEmployees.slice(4,6).map((employee,i)=>({...employee,role:i?'Secretary':'Chairperson'})),
    minutes:'The committee heard the officer and reviewed the checklist.'}];
  c.investigation={version:1,ready:true,'Investigation Start Date':c.dateSubmitted,'Investigation Completion Date':'2026-11-23',
    'Lead Investigator':c.assignedHrOfficer,'Investigation Scope':'Review the personnel file sign-off.',
    'Investigation Methodology':'Inspect the checklist and interview the reviewing officer.','Investigation Summary':'The second review was missing at sign-off.',
    'Financial loss established':'No','Employee notified':'Yes','Date of Notification':c.dateSubmitted,'Employee attended hearing':'Yes','Opportunity to respond':'Yes',
    'Employee’s Verbal Defence':'The officer understood that the second review had been completed.',
    'Overall Committee Findings':'The second review was missing.','Overall Finding Outcome':'Substantiated','Committee Conclusion':'Provide corrective training.',
    'Basis for Conclusion':'The committee reviewed the checklist.',allegations:[{reference:'ALG-01','Allegation Description':c.form['Detailed Incident Description'],
    'Established Facts':'The second review box is blank.','Investigation Findings':'The required sign-off was missing.','Finding Outcome':'Substantiated','Justification for Finding':'The checklist shows only one reviewer.'}]};
  c.dcDecisions={version:1,investigationVersion:1,ready:true,rows:[{id:'DEC-01',type:'Mandatory Training',description:'Corrective Training',scope:'ALG-01',
    fields:{'Training Title':'File review controls','Training Objective':'Verify both sign-offs.','Completion Deadline':'2026-12-15','Responsible Department':'Human Resources'}}]};
  c.findings=c.investigation['Investigation Summary'];
  c.decision='Mandatory Training';
  c.submittedReports=JSON.parse(JSON.stringify([{...reviewReport(c,submittedAt),originalSubmission:c.form,status:'Pending Approval',submittedAt,submittedBy:c.assignedHrOfficerEmail,attestation}]));
  const review={version:1,status:'Returned for Edit',date:returnedAt,reviewer:'HR Manager',email:managerEmail,sections:['Committee Conclusion'],reason:'Explain how the missing sign-off supports the training recommendation.',comment:''};
  c.approvalHistory=[review];
  c.approvalTasks=[{id:c.reference+'-v1',version:1,date:submittedAt,recipient:managerEmail,status:review.status}];
  c.reportNotifications=[{taskId:c.approvalTasks[0].id,date:returnedAt,recipient:c.assignedHrOfficerEmail,message:review.reason}];
  c.reportDraft={version:2,status:'Draft',createdAt:returnedAt,correctionSummary:''};
  c.updatedAt=returnedAt;
  c.events=[{label:'Case submitted',date:c.dateSubmitted},{label:'Report submitted',date:submittedAt,author:c.assignedHrOfficerEmail},{label:'Report returned',date:returnedAt,author:review.reviewer,description:review.reason}];
}
MOCK_DISCIPLINARY_CASES.filter(c=>c.status==='RETURNED_FOR_EDIT').forEach(seedReturnedReport);

import {historyRows,closureReady,implementationStatuses,resolved,today} from './implementation.js';
import {canAccessDisciplinaryCapability} from './disciplinary-action.access.js';

export function canReadHistory(user) {
  return !!user?.email && canAccessDisciplinaryCapability(user,'manage') && canAccessDisciplinaryCapability(user,'history');
}
export function scopedHistory(user) {
  if (!canReadHistory(user)) return [];
  return managementCases(user,getDisciplinaryRole(user)).flatMap(c=>historyRows(c).map(row=>({...row,c})));
}
export function employeeOutcomeSummary(user,employeeId) {
  if (!employeeId) return [];
  return scopedHistory(user).filter(r=>r.final && r.c.employeeId===employeeId).map(r=>({
    reference:r.c.reference,decision:r.decision,description:r.description,effective:r.effective,approvalDate:r.reviewDate,status:r.status
  }));
}

function implementationCase(user,id,updatedAt) {
  const role=getDisciplinaryRole(user);
  const c=managementCases(user,role).find(r=>r.id===id);
  if (!canReadHistory(user) || role!=='hr-officer' || !c || c.assignedHrOfficerEmail!==user.email.toLowerCase() ||
      !['PENDING_IMPLEMENTATION','APPROVED'].includes(c.status)) throw new Error('Select an assigned case with an approved final decision.');
  if(c.updatedAt!==updatedAt) throw new Error('The case changed. Reopen the record before saving.');
  return c;
}
function recordImplementationEvent(c,changes,user,label,description) {
  const date=new Date(Math.max(Date.now(),Date.parse(c.updatedAt)+1)).toISOString();
  const updated={...c,...changes,updatedAt:date,events:[...timeline(c),{date,label,author:user.email,description}]};
  sessionStorage.setItem(storageKey,JSON.stringify([updated,...readLocalCases().filter(item=>item.id!==c.id)]));
  return updated;
}
const validDay = day => typeof day==='string' && /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10)===day;
export function recordImplementation(user,id,updatedAt,key,input) {
  const c=implementationCase(user,id,updatedAt);
  const row=historyRows(c).find(r=>r.key===key && r.final && r.applicable && r.version===c.submittedReports.at(-1).version);
  if(!row || resolved(row.status)) throw new Error('This action is unavailable for progress updates.');
  const {status,target,actual}=input, responsible=input.responsible?.trim(), comments=input.comments?.trim(), authority=input.authority?.trim();
  if(!implementationStatuses.includes(status) || !responsible || !validDay(target)) throw new Error('Choose a status, responsible officer or department and target date.');
  if(actual && (!validDay(actual)||actual>today()||actual<row.reviewDate.slice(0,10))) throw new Error('Enter an actual date between approval and today.');
  if(status==='Overdue' && target>=today()) throw new Error('An overdue action requires a past target date.');
  const evidence=[...(row.action.evidence||[])];
  for(const f of input.files||[]) {
    if(!f.name || !(f.size>=0) || f.size>50*1024*1024 || evidence.length>=10) throw new Error('Choose up to ten evidence files of at most 50 MiB each.');
    evidence.push({name:f.name,size:f.size,type:f.type || '',recordedBy:user.email});
  }
  if(status==='Implemented' && (!actual || (!comments && !evidence.length))) throw new Error('Record the actual date and provide implementation comments or supporting evidence.');
  if(['Cancelled Through Authorised Process','Not Applicable'].includes(status) && (!authority || !comments)) throw new Error('Record the authorisation reference and resolution comments.');
  const action={status,target,actual:actual||'',responsible,comments,authority,evidence};
  return recordImplementationEvent(c,{implementationActions:{...c.implementationActions,[key]:action}},user,'Implementation updated',[row.decision,status,responsible,target,actual,comments,authority,...evidence.map(f=>f.name)].filter(Boolean).join(' · '));
}
export function closeDisciplinaryCase(user,id,updatedAt,date,comments) {
  const c=implementationCase(user,id,updatedAt);
  if(!closureReady(c)) throw new Error('Resolve all implementation and investigation actions before closure.');
  const earliest=historyRows(c).filter(r=>r.final).map(r=>r.action.actual || r.reviewDate.slice(0,10)).sort().at(-1);
  if(!validDay(date) || date>today() || date<earliest || !comments?.trim()) throw new Error('Enter closure comments and a date between completion and today.');
  const closure={date,comments:comments.trim(),officer:[user.firstName,user.lastName].filter(Boolean).join(' ') || user.email,email:user.email};
  return recordImplementationEvent(c,{status:'CLOSED',overdue:false,closure},user,'Case closed',date+' · '+closure.comments);
}

// Archived fictional cases carry a concise decision record, separate from live investigations.
for (const c of MOCK_DISCIPLINARY_CASES.filter(item=>['CLOSED','APPROVED'].includes(item.status))) {
  const training=c.outcome==='Counselling and monitoring';
  const type=training?'Mandatory Training':c.outcome==='Written warning'?'Written Warning':'Final Written Warning';
  const date=c.hearingDate+'T15:00:00Z';
  const decision={type,scope:'Overall Case',description:training?'Counselling':type==='Written Warning'?'Violation of Company Policy':'Final Disciplinary Caution',
    fields:training?{'Training Objective':'Counselling and monitoring'}:{'Warning Effective Date':c.hearingDate}};
  const section=(title,data)=>({title,data,populated:true});
  c.submittedReports=[{version:1,reference:c.reference,createdAt:date,submittedAt:date,submittedBy:c.assignedHrOfficerEmail,status:'Approved',sections:[
    section('Employee Information',{'Employee ID':c.employeeId,Name:c.employeeName,Department:c.department}),
    section('Original Allegations',{'Incident title':c.form['Incident Title'],Category:c.category}),
    section('Committee Conclusion',{'Overall Finding Outcome':'Substantiated'}),
    section('DC Decisions and Descriptions',[decision])
  ]}];
  c.approvalHistory=[{status:'Approved',version:1,date,reviewer:'HR Manager',email:managerEmail,sections:[],comment:''}];
  c.approvedOutcomes=[{employeeId:c.employeeId,caseReference:c.reference,version:1,date,decisions:[decision],implementation:true}];
  if(c.status==='CLOSED'){
    c.implementationActions={'1-0':{status:'Implemented',responsible:c.assignedHrOfficer,target:c.hearingDate,actual:c.hearingDate,comments:'Completion recorded in the archived case.',evidence:[]}};
    c.closure={date:c.hearingDate,officer:c.assignedHrOfficer,comments:'Approved action completed.'};
  } else c.status='PENDING_IMPLEMENTATION';
}
