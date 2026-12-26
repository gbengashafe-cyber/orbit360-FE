import { Link } from 'react-router';
import { PaginationIconsOnly } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import { DataPanel, PageHeader, StatCard, StatusBadge, formatDate } from '@/components/system';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useGlobalContext } from '@/state/context';
import { logger } from '@/utils';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AuthorizationViewDialog } from './authorization-center-dialog';
import { canAuthorizeRequest } from './authorization-permissions';
import { TransactionsTable } from './transaction-table';
import { usePendingAuthorizations } from './use-pending-authorizations';
import { submitAuthorization } from './authorization-actions';
import { loadItemDetails } from './authorization-item-loaders';

export default function AuthorizationCenter() {
  const { currentUser } = useGlobalContext();
  const {
    stats,
    modules,
    activeModule,
    setActiveModule,
    items,
    page,
    setPage,
    pagination,
    rows,
    setRows,
    statsLoading,
    statsError,
    itemsError,
    tabIsLoading,
    refresh,
  } = usePendingAuthorizations();

  const [viewing, setViewing] = useState(null);
  const [authorizing, setAuthorizing] = useState(false);

  // Errors are rethrown so the dialog can show them inline, next to the note the user is editing.
  const handleAuthorize = async (item, action, note) => {
    setAuthorizing(true);
    try {
      const response = await submitAuthorization(viewing.moduleName, item, action, note);
      toast.success('Success', {
        description:
          response?.message || `${viewing.moduleName} ${action === 'approve' ? 'authorized' : 'rejected'} successfully`,
      });
      setViewing(null);
      refresh();
    } catch (error) {
      logger.error({ caller: 'Handle item authorization', payload: error });
      throw error;
    } finally {
      setAuthorizing(false);
    }
  };

  const openItem = async (item) => {
    try {
      setViewing({ moduleName: activeModule, item: await loadItemDetails(activeModule, item) });
    } catch (error) {
      toast.error('Error', { description: error.message });
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader title="Authorization center" description="Review authorizations and approvals." />
        <div className="grid md:grid-flow-col gap-4 md:justify-between items-end">
          <StatCard label="Pending authorization" value={!modules.length ? '–' : stats.total} tone="pending" />
          <Button variant="outline" size="icon" onClick={refresh} title="Refresh" aria-label="Refresh">
            <RefreshCw className={`w-4 h-4 ${statsLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        {!modules.length ? (
          <DataPanel
            loading={statsLoading}
            error={statsError}
            onRetry={refresh}
            isEmpty
            empty={{ title: 'Nothing to authorize', description: 'Requests awaiting your authorization will appear here.' }}
          />
        ) : (
        <Card>
          <CardContent className="pt-6">
            <Tabs value={activeModule} onValueChange={setActiveModule}>
              <TabsList className="flex flex-wrap justify-start h-auto gap-x-4">
                {modules.map((moduleName) => (
                  <TabsTrigger value={moduleName} key={moduleName} className="capitalize py-3 px-8">
                    {moduleName === 'staffMovement' ? 'Staff movement' : moduleName} ({stats.breakdown[moduleName]})
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value={activeModule} className="mt-6">
                {activeModule === 'staffMovement' ? (
                  <DataPanel
                    loading={tabIsLoading}
                    error={itemsError}
                    onRetry={refresh}
                    isEmpty={!items.length}
                    empty={{ title: 'No Staff Movement authorizations', description: 'Requests requiring your authorization will appear here.' }}
                  >
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr>
                            <th className="p-3 font-medium">Reference</th>
                            <th className="p-3 font-medium">Employee</th>
                            <th className="p-3 font-medium">Proposed assignment</th>
                            <th className="p-3 font-medium">Expected resumption</th>
                            <th className="p-3 font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {items.map((item) => (
                            <tr key={item.id} className="border-t hover:bg-muted/30">
                              <td className="p-3"><Link className="text-primary" to={'/staff-movement/' + item.id} state={{ action: 'AUTHORIZE' }}>{item.reference || 'Movement #' + item.id}</Link></td>
                              <td className="p-3">{item.employee?.name || 'Restricted'}</td>
                              <td className="p-3">{item.proposed?.departmentName || '—'}<span className="block text-xs text-muted-foreground">{item.proposed?.companyName}</span></td>
                              <td className="p-3 tabular-nums">{formatDate(item.expectedResumptionDate)}</td>
                              <td className="p-3"><StatusBadge status={item.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </DataPanel>
                ) : (
                  <DataPanel
                    loading={tabIsLoading}
                    error={itemsError}
                    onRetry={refresh}
                    isEmpty={!items.length}
                    empty={{ title: 'Nothing to authorize', description: 'Requests awaiting your authorization will appear here.' }}
                  >
                    <TransactionsTable moduleName={activeModule} transactions={items} setViewingItem={openItem} />
                  </DataPanel>
                )}
                {tabIsLoading || itemsError || !items.length ? null : (
                  <div className="my-6 mt-14">
                    <PaginationIconsOnly
                      currentPage={page}
                      pages={pagination?.pages || 1}
                      setRows={setRows}
                      setCurrentPage={setPage}
                      rows={rows}
                    />
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
        )}

        {viewing ? (
          <AuthorizationViewDialog
            moduleName={viewing.moduleName}
            viewingItem={viewing.item}
            canAuthorize={canAuthorizeRequest(viewing.moduleName, viewing.item, currentUser)}
            authorizing={authorizing}
            onAuthorize={handleAuthorize}
            onOpenChange={(open) => {
              if (!open) setViewing(null);
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
