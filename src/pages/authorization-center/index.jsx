import { PaginationIconsOnly } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useGlobalContext } from '@/state/context';
import { logger } from '@/utils';
import { ClipboardList, RefreshCw, XCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AuthorizationViewDialog } from './authorization-center-dialog';
import { canAuthorizeRequest } from './authorization-permissions';
import { TransactionsTable } from './transaction-table';
import { usePendingAuthorizations } from './use-pending-authorizations';
import { submitAuthorization } from './authorization-actions';
import { loadItemDetails } from './authorization-item-loaders';

const CARD_CLASS = 'bg-white/90 backdrop-blur-sm border-gray-200 shadow-xl shadow-gray-200/50';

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
    <div className="p-4 lg:p-8 min-h-screen bg-[#F5F5F5]">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-purple-700 to-purple-800 rounded-2xl flex items-center justify-center shadow-lg shadow-purple-700/25">
            <ClipboardList className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Authorization Center</h1>
            <p className="text-gray-600">Central hub for all authorizations and approvals</p>
          </div>
        </div>

        <div className="grid md:grid-flow-col gap-4 md:justify-between items-end">
          <Card className={CARD_CLASS}>
            <CardContent className="p-6">
              <div className="flex gap-x-8 items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Pending Authorization</p>
                  <p className="text-2xl font-bold text-yellow-600">{statsLoading && !modules.length ? '–' : stats.total}</p>
                </div>
                <XCircle className="w-8 h-8 text-yellow-600" />
              </div>
            </CardContent>
          </Card>

          <Button variant="outline" size="icon" onClick={refresh} title="Refresh">
            <RefreshCw className={`w-4 h-4 ${statsLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        <Card className={CARD_CLASS}>
          <CardHeader>
            <CardTitle>All Authorizations</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={activeModule} onValueChange={setActiveModule}>
              <TabsList className="flex flex-wrap justify-start h-auto gap-x-4">
                {modules.map((moduleName) => (
                  <TabsTrigger value={moduleName} key={moduleName} className="capitalize py-3 px-8">
                    {moduleName} ({stats.breakdown[moduleName]})
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value={activeModule} className="mt-6">
                <TransactionsTable
                  moduleName={activeModule}
                  transactions={items}
                  setViewingItem={openItem}
                  isLoading={tabIsLoading}
                />
                <div className="my-6 mt-14">
                  <PaginationIconsOnly
                    currentPage={page}
                    pages={pagination?.pages || 1}
                    setRows={setRows}
                    setCurrentPage={setPage}
                    rows={rows}
                  />
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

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
