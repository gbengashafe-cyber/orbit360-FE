import { Badge } from '@/components/ui/badge';
import DisciplinaryDashboard from './DisciplinaryDashboard';
import HearingManagement from './HearingManagement';
import Investigation from './Investigation';
import CommitteeDecisions from './CommitteeDecisions';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageHeader } from '@/components/system';
import {
  DISCIPLINARY_ROLES,
  getDevelopmentRoleSimulation,
  getDisciplinaryRole,
  setDevelopmentRoleSimulation,
} from './disciplinary-action.access';
import { DISCIPLINARY_ROUTES } from './disciplinary-action.routes';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { useEffect, useState } from 'react';
import { useGlobalContext } from '@/state/context';
import { Link, useLocation } from 'react-router';

import CommitteeReport from './CommitteeReport';
import DisciplinaryHistory from './DisciplinaryHistory';
import {canReadHistory} from './disciplinary-action.mock';
import Settings from './Settings';
import {canViewDisciplinarySettings} from './disciplinary-action.access';
import Analytics from './Analytics';
import PendingApprovals from './PendingApprovals';
const PAGES = {
  [DISCIPLINARY_ROUTES.reportReview]: {title:'Review and Submit Disciplinary Committee Report',description:'Review the consolidated case record before sending it for approval.',capability:'reportReview'},
  [DISCIPLINARY_ROUTES.dashboard]: { title: 'Disciplinary Dashboard', description: 'Review disciplinary case activity, workflow status and outstanding actions.', capability: 'dashboard' },
  [DISCIPLINARY_ROUTES.initiate]: { title: 'Initiate Disciplinary Case', description: 'Start a new disciplinary case and capture the initial allegation details.', capability: 'initiate' },
  [DISCIPLINARY_ROUTES.mine]: { title: 'My Initiated Cases', description: 'Track disciplinary cases initiated by you and their current workflow status.', capability: 'mine' },
  [DISCIPLINARY_ROUTES.manage]: { title: 'Disciplinary Case Management', description: 'Review case assignments, investigations, hearings and reports.', capability: 'manage' },
  [DISCIPLINARY_ROUTES.hearing]: { title: 'DC Hearing Management', description: 'Plan and record Disciplinary Committee hearing activity.', capability: 'hearing' },
  [DISCIPLINARY_ROUTES.investigation]: { title: 'Investigation and Findings', description: 'Capture investigation activities, evidence and findings for a disciplinary case.', capability: 'investigation' },
  [DISCIPLINARY_ROUTES.decisions]: { title: 'Disciplinary Committee Decisions', description: 'Record the committee’s decisions for each allegation or the overall case.', capability: 'decisions' },
  [DISCIPLINARY_ROUTES.approvals]: { title: 'Pending Approvals', description: 'Review disciplinary reports awaiting HR Manager approval.', capability: 'approvals' },
  [DISCIPLINARY_ROUTES.history]: { title: 'Disciplinary History', description: 'View approved disciplinary records and employee case history.', capability: 'history' },
  [DISCIPLINARY_ROUTES.reports]: { title: 'Disciplinary Reports and Analytics', description: 'Explore disciplinary trends and operational reporting views.', capability: 'reports' },
  [DISCIPLINARY_ROUTES.settings]: { title: 'Disciplinary Settings', description: 'Configure disciplinary workflow options and administrative rules.', capability: 'settings' },
};

const roleOptions = [
  [DISCIPLINARY_ROLES.INTERNAL_CONTROL, 'Internal Control'],
  [DISCIPLINARY_ROLES.INTERNAL_AUDIT, 'Internal Audit'],
  [DISCIPLINARY_ROLES.HR_OFFICER, 'HR Officer'],
  [DISCIPLINARY_ROLES.HR_MANAGER, 'HR Manager'],
];

function DevelopmentRoleSimulator({ user }) {
  const [role, setRole] = useState(getDevelopmentRoleSimulation() || 'none');

  if (!import.meta.env.DEV) return null;

  const handleChange = (value) => {
    setRole(value);
    setDevelopmentRoleSimulation(value === 'none' ? null : value);
  };

  return (
    <div className="rounded-lg border border-status-pending-line bg-status-pending-bg p-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div>
          <p className="text-sm font-semibold text-status-pending">Development-only role simulation</p>
          <p className="text-xs text-status-pending">This control is unavailable in production and does not change authentication or backend permissions.</p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="disciplinary-role-simulation" className="sr-only">Simulated disciplinary role</Label>
          <Select value={role} onValueChange={handleChange}>
            <SelectTrigger id="disciplinary-role-simulation" className="w-44 bg-white"><SelectValue placeholder="Use account role" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Use account role</SelectItem>
              {roleOptions.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <span className="sr-only">Current authenticated role: {getDisciplinaryRole(user) || 'not mapped'}</span>
    </div>
  );
}

export default function DisciplinaryActionPage() {
  const [,refresh] = useState(0);
  useEffect(() => {
    const changed = () => refresh(n => n + 1);
    window.addEventListener(DISCIPLINARY_ROLE_CHANGE_EVENT, changed);
    return () => window.removeEventListener(DISCIPLINARY_ROLE_CHANGE_EVENT, changed);
  }, []);
  const { currentUser } = useGlobalContext();
  const location = useLocation();
  const page = PAGES[location.pathname] || PAGES[DISCIPLINARY_ROUTES.dashboard];
  const currentRole = getDisciplinaryRole(currentUser);
  const isReadOnlyCaseManagement = page.capability === 'manage' && currentRole === DISCIPLINARY_ROLES.HR_MANAGER;

  if (page.capability === 'dashboard') {
    if (!canAccessDisciplinaryCapability(currentUser, 'dashboard')) return <p role="status">Your account requires permission to access this section.</p>;
    return <DisciplinaryDashboard key={currentRole}>{import.meta.env.DEV && <DevelopmentRoleSimulator user={currentUser} />}</DisciplinaryDashboard>;
  }

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader title={page.title} description={page.description}>
          <Breadcrumb className="pt-2">
            <BreadcrumbList>
              <BreadcrumbItem><Link className="transition-colors hover:text-foreground" to={DISCIPLINARY_ROUTES.dashboard}>Disciplinary Action</Link></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{page.title}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </PageHeader>

        <DevelopmentRoleSimulator user={currentUser} />

        {page.capability==='reports' ? canAccessDisciplinaryCapability(currentUser,'reports') ? <Analytics key={currentUser.email+currentRole} user={currentUser}/> : <p>Reporting permission required.</p> : page.capability==='settings' ? currentUser?.email && canViewDisciplinarySettings(currentUser) ? <Settings user={currentUser}/> : <p>Administrative permission required.</p> : page.capability==='history' ? canReadHistory(currentUser) ? <DisciplinaryHistory key={currentUser.email+currentRole} user={currentUser} role={currentRole}/> : <p>Disciplinary history access required.</p> : page.capability==='reportReview' ? currentUser?.email && canAccessDisciplinaryCapability(currentUser,'decisions') ? <CommitteeReport key={currentUser.email+currentRole+location.search} user={currentUser} role={currentRole}/> : <p>HR Officer access required.</p> : page.capability==='approvals' ? currentUser?.email && canAccessDisciplinaryCapability(currentUser,'approvals') ? <PendingApprovals key={currentUser.email} user={currentUser}/> : <p>HR Manager access required.</p> : ['initiate','mine','manage','hearing','investigation','decisions'].includes(page.capability) ? (
          currentUser?.email && canAccessDisciplinaryCapability(currentUser,page.capability==='investigation'?'manage':page.capability)
            ? page.capability === 'decisions' ? <CommitteeDecisions key={currentUser.email+currentRole} user={currentUser} role={currentRole}/> : page.capability === 'investigation' ? <Investigation key={currentUser.email+currentRole} user={currentUser} role={currentRole}/> : page.capability === 'hearing' ? <HearingManagement key={currentUser.email+currentRole} user={currentUser} role={currentRole}/> : page.capability === 'initiate'
              ? <CaseIntake key={currentUser.email+currentRole+location.search} user={currentUser} role={currentRole}/>
              : page.capability === 'mine' ? <MyInitiatedCases key={currentUser.email} user={currentUser}/> : <CaseManagement key={currentUser.email+currentRole} user={currentUser} role={currentRole}/>
            : <p role="status">Your account requires permission to access this section.</p>
        ) : <Card>
          <CardContent className="flex flex-col gap-4 p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info">Frontend placeholder</Badge>
              {currentRole ? <Badge variant="outline">{roleOptions.find(([value]) => value === currentRole)?.[1] || currentRole}</Badge> : null}
              {isReadOnlyCaseManagement ? <Badge variant="neutral">Read-only review</Badge> : null}
            </div>
            <div>
              <h2 className="text-section-title text-foreground">{page.title}</h2>
              <p className="mt-2 max-w-[68ch] text-sm text-muted-foreground">
                {isReadOnlyCaseManagement
                  ? 'This page is currently a read-only HR Manager review entry point. Functional case records and approval actions will be added after the business requirements are confirmed.'
                  : 'This page establishes the approved navigation and workflow entry point. Functional case forms, records and integrations will be added after the business requirements are confirmed.'}
              </p>
            </div>
          </CardContent>
        </Card>}
      </div>
    </div>
  );
}

import CaseIntake from './CaseIntake';
import CaseManagement from './CaseManagement';
import MyInitiatedCases from './MyInitiatedCases';
import { canAccessDisciplinaryCapability, DISCIPLINARY_ROLE_CHANGE_EVENT } from './disciplinary-action.access';
