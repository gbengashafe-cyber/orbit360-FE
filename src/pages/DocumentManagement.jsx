import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { documentService } from '@/api';
import { DeletionRequests } from '@/components/documents/DeletionRequests';
import { DocumentBrowser } from '@/components/documents/DocumentBrowser';
import { CreateFolderDialog, ReasonDialog, UploadDocumentDialog } from '@/components/documents/DocumentDialogs';
import { isOnboardingDocument, loadDocumentLibrary, openDocument } from '@/components/documents/documents';
import { ConfirmDialog, DataPanel, PageHeader, RowActions } from '@/components/system';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useGlobalContext } from '@/state/context';

// Created by the system; the API refuses to delete them.
const DEFAULT_FOLDERS = [
  'Employee Contracts',
  'Company Policies',
  'Performance Reviews',
  'Onboarding Documents',
  'Memos & Announcements',
  'Templates',
];
const DELETIONS_TAB = 'deletions';
const PAGE_SIZE = 25;
const EMPTY_QUEUE = { requests: [], total: 0, page: 1, pageSize: PAGE_SIZE, loading: true, error: null };

const isDefaultFolder = (folder) => !folder.parent_folder_id && DEFAULT_FOLDERS.includes(folder.name);

const HEADER = {
  title: 'Document management',
  description: 'Store HR files and control who can open them.',
};

export default function DocumentManagement() {
  const { currentUser, isLoadingUser } = useGlobalContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [library, setLibrary] = useState({ folders: [], documents: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [folderId, setFolderId] = useState(null);
  const [queue, setQueue] = useState(EMPTY_QUEUE);
  const [dialog, setDialog] = useState(null); // 'folder' | 'upload'
  const [publishing, setPublishing] = useState(null);
  const [deleting, setDeleting] = useState(null); // { item, type }
  const [savingAccess, setSavingAccess] = useState(false);

  const permissions = (currentUser?.permissions ?? []).map((permission) => String(permission).toUpperCase());
  const canManage = permissions.includes('MANAGE_DOCUMENTS');
  const canReview = permissions.includes('APPROVE_DOCUMENT_DELETION');
  const tab = canReview && (!canManage || searchParams.get('tab') === DELETIONS_TAB) ? DELETIONS_TAB : 'documents';

  const refreshLibrary = useCallback(async () => {
    try {
      setLibrary(await loadDocumentLibrary());
      setLoadError(null);
    } catch (error) {
      setLoadError(error?.message || 'Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadQueue = useCallback(async (page = 1) => {
    try {
      const response = await documentService.getPendingDeletions(page, PAGE_SIZE);
      const requests = response?.data ?? [];
      // Deciding the last request on a page leaves it empty: step back to the previous one.
      if (!requests.length && page > 1) return loadQueue(page - 1);
      setQueue({
        requests,
        total: response?.pagination?.total ?? requests.length,
        page,
        pageSize: PAGE_SIZE,
        loading: false,
        error: null,
      });
    } catch (error) {
      setQueue({ ...EMPTY_QUEUE, loading: false, error: error?.message || 'Check your connection and try again.' });
    }
  }, []);

  useEffect(() => {
    if (canManage) refreshLibrary();
  }, [canManage, refreshLibrary]);

  useEffect(() => {
    if (canReview) loadQueue();
  }, [canReview, loadQueue]);

  const refreshAll = () => {
    if (canManage) refreshLibrary();
    if (canReview) loadQueue(queue.page);
  };

  const folderName = library.folders.find((folder) => folder.id === folderId)?.name ?? 'All folders';

  const handleOpen = async (document) => {
    try {
      await openDocument(document);
    } catch (error) {
      toast.error("Couldn't download the document", { description: error?.message });
    }
  };

  const handleCreateFolder = async (name) => {
    try {
      await documentService.createFolder({ name, parent_folder_id: folderId });
      setDialog(null);
      await refreshLibrary();
      toast.success('Folder created', { description: name });
    } catch (error) {
      return error?.message || "Couldn't create the folder. Try again.";
    }
  };

  const handleUpload = async (formData) => {
    if (folderId) formData.append('folder_id', folderId);
    try {
      await documentService.createDocument(formData);
      setDialog(null);
      await refreshLibrary();
      toast.success('Document uploaded', { description: formData.get('name') });
    } catch (error) {
      return error?.message || "Couldn't upload the document. Try again.";
    }
  };

  const changeAccess = async (document, accessLevel) => {
    setSavingAccess(true);
    try {
      await documentService.updateDocument(document.id, { access_level: accessLevel });
      await refreshLibrary();
      toast.success(accessLevel === 'public' ? 'Shared with all employees' : 'Limited to HR only', {
        description: document.name,
      });
    } catch (error) {
      toast.error("Couldn't change who can open the document", { description: error?.message });
    } finally {
      setSavingAccess(false);
      setPublishing(null);
    }
  };

  const handleDeletionRequest = async (reason) => {
    const { item, type } = deleting;
    try {
      if (type === 'folder') await documentService.requestFolderDeletion(item.id, reason);
      else await documentService.requestDocumentDeletion(item.id, reason);
      setDeleting(null);
      refreshAll();
      toast.success('Deletion request submitted', { description: item.name });
    } catch (error) {
      return error?.message || "Couldn't submit the request. Try again.";
    }
  };

  const documentActions = (document) => {
    const locked = isOnboardingDocument(document) || document.pending_deletion;
    return (
      <RowActions
        ariaLabel={`Actions for ${document.name}`}
        items={[
          { label: 'Download', onSelect: () => handleOpen(document) },
          {
            label: 'Share with all employees…',
            onSelect: () => setPublishing(document),
            hidden: locked || document.access_level === 'public',
          },
          {
            label: 'Limit to HR only',
            onSelect: () => changeAccess(document, 'private'),
            hidden: locked || document.access_level !== 'public',
          },
          {
            label: 'Request deletion…',
            onSelect: () => setDeleting({ item: document, type: 'document' }),
            destructive: true,
            hidden: locked,
          },
        ]}
      />
    );
  };

  const folderActions = (folder, open) => (
    <RowActions
      ariaLabel={`Actions for ${folder.name}`}
      items={[
        { label: 'Open', onSelect: open },
        {
          label: 'Request deletion…',
          onSelect: () => setDeleting({ item: folder, type: 'folder' }),
          destructive: true,
          hidden: isDefaultFolder(folder) || folder.pending_deletion,
        },
      ]}
    />
  );

  if (!isLoadingUser && currentUser && !canManage && !canReview) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader {...HEADER} />
        <DataPanel error="Your account does not have permission to manage documents. Company documents are in your Document hub." />
      </div>
    );
  }

  const browser = (
    <DocumentBrowser
      {...library}
      loading={loading || isLoadingUser}
      error={loadError}
      onRetry={() => {
        setLoading(true);
        refreshLibrary();
      }}
      folderId={folderId}
      onFolderChange={setFolderId}
      onOpenDocument={handleOpen}
      showAccess
      renderFolderActions={folderActions}
      renderDocumentActions={documentActions}
    />
  );
  const deletionRequests = (
    <DeletionRequests
      queue={queue}
      currentUserId={currentUser?.id}
      onPageChange={loadQueue}
      onRetry={() => loadQueue(queue.page)}
      onDecided={refreshAll}
    />
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader
        {...HEADER}
        actions={
          canManage && tab === 'documents' ? (
            <>
              <Button variant="secondary" onClick={() => setDialog('folder')}>
                Create folder
              </Button>
              <Button onClick={() => setDialog('upload')}>Upload document</Button>
            </>
          ) : null
        }
      />

      {canManage && canReview ? (
        <Tabs
          value={tab}
          onValueChange={(value) => setSearchParams(value === DELETIONS_TAB ? { tab: value } : {}, { replace: true })}
        >
          <TabsList>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value={DELETIONS_TAB}>Deletion requests ({queue.total})</TabsTrigger>
          </TabsList>
          <TabsContent value="documents" className="mt-4">
            {browser}
          </TabsContent>
          <TabsContent value={DELETIONS_TAB} className="mt-4">
            {deletionRequests}
          </TabsContent>
        </Tabs>
      ) : canReview ? (
        deletionRequests
      ) : (
        browser
      )}

      <CreateFolderDialog
        open={dialog === 'folder'}
        onOpenChange={(open) => !open && setDialog(null)}
        folderName={folderName}
        onSubmit={handleCreateFolder}
      />
      <UploadDocumentDialog
        open={dialog === 'upload'}
        onOpenChange={(open) => !open && setDialog(null)}
        folderName={folderName}
        onSubmit={handleUpload}
      />
      <ConfirmDialog
        open={Boolean(publishing)}
        onOpenChange={(open) => !open && setPublishing(null)}
        title="Share this document with all employees?"
        description={`Every signed-in employee will be able to download "${publishing?.name ?? ''}" from their Document hub.`}
        confirmLabel="Share document"
        cancelLabel="Keep HR only"
        loading={savingAccess}
        onConfirm={() => changeAccess(publishing, 'public')}
      />
      <ReasonDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Request deletion of "${deleting?.item.name ?? ''}"?`}
        description={
          deleting?.type === 'folder'
            ? 'If another reviewer approves, the folder and everything in it will be permanently deleted.'
            : 'If another reviewer approves, the document will be permanently deleted.'
        }
        confirmLabel="Request deletion"
        cancelLabel={deleting?.type === 'folder' ? 'Keep folder' : 'Keep document'}
        reasonLabel="Reason"
        destructive
        onSubmit={handleDeletionRequest}
      />
    </div>
  );
}
