import { useNavigate } from 'react-router';
import { PaginationIconsOnly } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import { DataPanel, PageHeader, StatCard } from '@/components/system';
import { Tabs, TabsContent, TabsCount, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useGlobalContext } from '@/state/context';
import { logger } from '@/utils';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AuthorizationViewDialog } from './authorization-center-dialog';
import { moduleLabel } from './authorization-constants';
import { canAuthorizeRequest } from './authorization-permissions';
import { StaffMovementTable, TransactionsTable } from './transaction-table';
import { usePendingAuthorizations } from './use-pending-authorizations';
import { submitAuthorization } from './authorization-actions';
import { loadItemDetails } from './authorization-item-loaders';

export default function AuthorizationCenter() {
  const navigate = useNavigate();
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
      toast.success(action === 'approve' ? 'Request authorized' : 'Request rejected', { description: response?.message });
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
      toast.error("Couldn't open the request", { description: error?.message || 'Try again in a moment.' });
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader
          title="Authorization center"
          description="Review authorizations and approvals."
          actions={
            <Button variant="outline" size="icon" onClick={refresh} title="Refresh requests" aria-label="Refresh requests">
              <RefreshCw className={statsLoading ? 'animate-spin' : ''} aria-hidden="true" />
            </Button>
          }
        />
        <StatCard
          label="Pending authorization"
          value={!modules.length ? '–' : stats.total}
          tone="pending"
          className="sm:max-w-xs"
        />
        {!modules.length ? (
          <DataPanel
            loading={statsLoading}
            error={statsError}
            onRetry={refresh}
            isEmpty
            empty={{ title: 'Nothing to authorize', description: 'Requests awaiting your authorization will appear here.' }}
          />
        ) : (
          <Tabs value={activeModule} onValueChange={setActiveModule}>
            <TabsList aria-label="Request types">
              {modules.map((moduleName) => (
                <TabsTrigger value={moduleName} key={moduleName}>
                  {moduleLabel(moduleName)}
                  <TabsCount>{stats.breakdown[moduleName]}</TabsCount>
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value={activeModule} className="mt-4">
              <DataPanel
                loading={tabIsLoading}
                error={itemsError}
                onRetry={refresh}
                isEmpty={!items.length}
                empty={{ title: 'Nothing to authorize', description: 'Requests awaiting your authorization will appear here.' }}
                footer={
                  <div className="px-4 py-6">
                    <PaginationIconsOnly
                      currentPage={page}
                      pages={pagination?.pages || 1}
                      setRows={setRows}
                      setCurrentPage={setPage}
                      rows={rows}
                    />
                  </div>
                }
              >
                {activeModule === 'staffMovement' ? (
                  <StaffMovementTable
                    movements={items}
                    onOpen={(movement) => navigate('/staff-movement/' + movement.id, { state: { action: 'AUTHORIZE' } })}
                  />
                ) : (
                  <TransactionsTable moduleName={activeModule} transactions={items} setViewingItem={openItem} />
                )}
              </DataPanel>
            </TabsContent>
          </Tabs>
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
