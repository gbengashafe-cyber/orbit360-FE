import { categories, decisionDescriptions, decisionFields } from './configuration-defaults.js';
import { canViewDisciplinarySettings } from './disciplinary-action.access.js';
export const tabs = [
  'Misconduct Categories',
  'Misconduct Subcategories',
  'Severity Levels',
  'DC Decisions',
  'Decision Descriptions',
  'Evidence Categories',
  'Committee Roles',
  'Workflow and SLA Settings',
  'Notification Settings',
];
export const conditionalFields = [
  'Proposed Effective Date',
  'End Date',
  'Duration in Days',
  'Financial Amount',
  'Proposed Grade',
];
export const parentTab = { [tabs[1]]: tabs[0], [tabs[4]]: tabs[3] };
const storage = 'orbit360.disciplinary.settings.v1';
const seeds = [];
function add(tab, name, parent = '', extra = {}) {
  const id = tab + '|' + parent + '|' + name;
  seeds.push({
    id,
    tab,
    name,
    parent,
    code: name.toUpperCase().replace(/[^A-Z0-9]+/g, '_'),
    description: '',
    active: true,
    order: seeds.length + 1,
    ...extra,
  });
  return id;
}
for (const [name, children] of Object.entries(categories)) {
  const id = add(tabs[0], name);
  for (const child of children) add(tabs[1], child, id);
}
for (const [name, children] of Object.entries(decisionDescriptions)) {
  const id = add(tabs[3], name, '', {
    implementation: !['Exonerated', 'Further Investigation'].includes(name),
    final: name !== 'Further Investigation',
  });
  for (const child of children) add(tabs[4], child, id);
}
for (const name of ['Minor Misconduct', 'Major Misconduct', 'Gross Misconduct', 'To Be Determined']) add(tabs[2], name);
for (const name of ['Document', 'Email', 'Image', 'Audio', 'Video', 'Other']) add(tabs[5], name);
for (const name of ['Chairperson', 'Secretary', 'Committee Member', 'Observer']) add(tabs[6], name);
for (const name of [
  'Initial HR Review',
  'Investigation Completion',
  'DC Hearing Scheduling',
  'Report Preparation',
  'HR Manager Approval',
  'Returned Report Correction',
  'Sanction Implementation',
])
  add(tabs[7], name, '', { days: 7, basis: 'Calendar days' });
for (const name of ['Report submitted', 'Manager decision']) add(tabs[8], name, '', { event: name });
export function configuration() {
  return JSON.parse(globalThis.sessionStorage?.getItem(storage) || 'null') || seeds;
}
export function options(tab, parent) {
  const all = configuration();
  const parentId = parent === undefined ? null : all.find((r) => r.tab === parentTab[tab] && r.name === parent && r.active)?.id;
  return all
    .filter((r) => r.tab === tab && r.active && (parent === undefined || r.parent === parentId))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}
export const names = (tab, parent) => options(tab, parent).map((r) => r.name);
export function fieldsFor(type) {
  return [...new Set([...(decisionFields[type] || []), ...(options(tabs[3]).find((r) => r.name === type)?.fields || [])])];
}
export function saveSetting(user, tab, input) {
  if (!user?.email || !canViewDisciplinarySettings(user)) throw Error('Administrative permission required.');
  const all = configuration(),
    old = all.find((r) => r.id === input.id),
    name = input.name.trim(),
    code = input.code.trim().toUpperCase();
  const row = { ...input, name, code, tab, id: old?.id || crypto.randomUUID(), order: Number(input.order) };
  if (!tabs.includes(tab) || !name || !code || !Number.isInteger(row.order) || row.order < 0)
    throw Error('Enter a name, code and non-negative display order.');
  if (!parentTab[tab]) row.parent = '';
  if (tab === tabs[8] && !['Report submitted', 'Manager decision'].includes(row.event || row.name))
    throw Error('Choose a notification event.');
  if (old && old.tab !== tab) throw Error('Configuration group mismatch.');
  const built = seeds.find((r) => r.id === row.id);
  if (built && [tabs[3], tabs[7], tabs[8]].includes(tab) && name !== built.name)
    throw Error('This built-in workflow name is reserved.');
  if (built && ['Others', 'Chairperson', 'Secretary'].includes(built.name) && (!row.active || name !== built.name))
    throw Error('This required option must stay active with its original name.');
  if (
    parentTab[tab] &&
    !all.some((r) => r.tab === parentTab[tab] && r.id === row.parent && (tab !== tabs[4] || r.name !== 'Others'))
  )
    throw Error('Select a valid parent option.');
  if (
    row.active &&
    all.some(
      (r) =>
        r.id !== row.id &&
        r.active &&
        r.tab === tab &&
        r.parent === row.parent &&
        (r.name.toLowerCase() === name.toLowerCase() || r.code === code),
    )
  )
    throw Error('An active option already uses this name or code.');
  if (
    tab === tabs[7] &&
    (!Number.isInteger(Number(row.days)) || Number(row.days) < 1 || !['Calendar days', 'Working days'].includes(row.basis))
  )
    throw Error('Enter a positive whole-day target and day basis.');
  sessionStorage.setItem(storage, JSON.stringify([...all.filter((r) => r.id !== row.id), row]));
}
export function approvalOverdue(date, now = new Date()) {
  const rule = options(tabs[7]).find((r) => r.name === 'HR Manager Approval');
  if (!rule) return false;
  const elapsed = Math.max(0, Math.floor((now - Date.parse(date)) / 86400000));
  if (rule.basis === 'Calendar days') return elapsed > rule.days;
  let days = Math.floor(elapsed / 7) * 5;
  const start = new Date(date).getUTCDay();
  for (let i = 1; i <= elapsed % 7; i++) {
    const weekday = (start + i) % 7;
    if (weekday !== 0 && weekday !== 6) days++;
  }
  return days > rule.days;
}

export function notificationsFor(event, payload) {
  return options(tabs[8])
    .filter((r) => (r.event || r.name) === event)
    .map((r) => ({ ...payload, message: [r.description, payload.message].filter(Boolean).join(' · ') }));
}
