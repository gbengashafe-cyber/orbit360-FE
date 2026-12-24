import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { DocumentBrowser } from '@/components/documents/DocumentBrowser';
import { loadDocumentLibrary, openDocument } from '@/components/documents/documents';
import { PageHeader } from '@/components/system';
import { Button } from '@/components/ui/button';

export default function CompanyDocuments() {
  const [library, setLibrary] = useState({ folders: [], documents: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [folderId, setFolderId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { folders, documents } = await loadDocumentLibrary();
      // The hub shows company documents only, even to HR users who can open private files elsewhere.
      setLibrary({ folders, documents: documents.filter((document) => document.access_level === 'public') });
      setLoadError(null);
    } catch (error) {
      setLoadError(error?.message || 'Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleOpen = async (document) => {
    try {
      await openDocument(document);
    } catch (error) {
      toast.error("Couldn't download the document", { description: error?.message });
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader title="Document hub" description="Find and download company policies, handbooks and documents." />
      <DocumentBrowser
        {...library}
        loading={loading}
        error={loadError}
        onRetry={load}
        folderId={folderId}
        onFolderChange={setFolderId}
        onOpenDocument={handleOpen}
        renderDocumentActions={(document) => (
          <Button variant="secondary" size="sm" aria-label={`Download ${document.name}`} onClick={() => handleOpen(document)}>
            Download
          </Button>
        )}
      />
    </div>
  );
}
