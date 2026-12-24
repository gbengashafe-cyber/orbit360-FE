import { Fragment, useMemo, useState } from 'react';
import { Folder } from 'lucide-react';
import { DataPanel, StatusBadge, formatDate } from '@/components/system';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DOCUMENT_TYPES, documentTypeLabel } from './documents';

const ROOT_LABEL = 'All folders';
const nameButton =
  'rounded-sm text-left font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const accessLabel = (document) => (document.access_level === 'public' ? 'All employees' : 'HR only');

/**
 * Folder and document list shared by HR Document management and the employee Document hub.
 * Search and filters look across every folder; otherwise the open folder's contents are listed.
 */
export function DocumentBrowser({
  folders,
  documents,
  loading,
  error,
  onRetry,
  folderId,
  onFolderChange,
  onOpenDocument,
  showAccess = false,
  renderFolderActions,
  renderDocumentActions,
}) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [access, setAccess] = useState('all');

  const foldersById = useMemo(() => new Map(folders.map((folder) => [folder.id, folder])), [folders]);
  const pathTo = (id) => {
    const path = [];
    for (let folder = foldersById.get(id); folder; folder = foldersById.get(folder.parent_folder_id)) path.unshift(folder);
    return path;
  };
  // Documents whose folder is missing stay reachable from the top level.
  const locationOf = (document) => (foldersById.has(document.folder_id) ? document.folder_id : null);

  const currentId = foldersById.has(folderId) ? folderId : null;
  const path = pathTo(currentId);
  const query = search.trim().toLowerCase();
  const isFiltering = Boolean(query) || type !== 'all' || access !== 'all';

  const matches = (document) =>
    (!query || `${document.name} ${document.employee_name ?? ''}`.toLowerCase().includes(query)) &&
    (type === 'all' || document.document_type === type) &&
    (access === 'all' || document.access_level === access);
  const visibleDocuments = documents.filter((document) => (isFiltering ? matches(document) : locationOf(document) === currentId));
  const visibleFolders = folders.filter((folder) => {
    if (!isFiltering) return (folder.parent_folder_id ?? null) === currentId;
    return Boolean(query) && type === 'all' && access === 'all' && folder.name.toLowerCase().includes(query);
  });

  const itemCount = (folder) => {
    const count =
      documents.filter((document) => document.folder_id === folder.id).length +
      folders.filter((item) => item.parent_folder_id === folder.id).length;
    return count === 1 ? '1 item' : `${count} items`;
  };
  const openFolder = (id) => {
    setSearch('');
    setType('all');
    setAccess('all');
    onFolderChange(id);
  };
  const locationLabel = (id) => [ROOT_LABEL, ...pathTo(id).map((folder) => folder.name)].join(' / ');

  return (
    <div className="space-y-3">
      <Breadcrumb aria-label="Folder path">
        <BreadcrumbList>
          {[{ id: null, name: ROOT_LABEL }, ...path].map((folder, index) => (
            <Fragment key={folder.id ?? 'root'}>
              {index > 0 ? <BreadcrumbSeparator /> : null}
              <BreadcrumbItem>
                {index === path.length ? (
                  <BreadcrumbPage>{folder.name}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <button type="button" onClick={() => openFolder(folder.id)}>
                      {folder.name}
                    </button>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>

      <DataPanel
        loading={loading}
        error={error}
        onRetry={onRetry}
        isEmpty={!visibleFolders.length && !visibleDocuments.length}
        empty={
          isFiltering
            ? { title: 'No matching documents', description: 'Try a different name or clear the filters.' }
            : { title: 'This folder is empty', description: 'Documents added here will appear in this list.' }
        }
        toolbar={
          <>
            <Input
              type="search"
              aria-label="Search documents and folders"
              placeholder="Search all folders"
              className="w-full sm:w-64"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Select value={type} onValueChange={setType}>
              <SelectTrigger aria-label="Filter by document type" className="w-full sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {DOCUMENT_TYPES.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {showAccess ? (
              <Select value={access} onValueChange={setAccess}>
                <SelectTrigger aria-label="Filter by access" className="w-full sm:w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All access</SelectItem>
                  <SelectItem value="public">All employees</SelectItem>
                  <SelectItem value="private">HR only</SelectItem>
                </SelectContent>
              </Select>
            ) : null}
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="hidden sm:table-cell">Type</TableHead>
              {showAccess ? <TableHead className="hidden sm:table-cell">Access</TableHead> : null}
              <TableHead className="hidden md:table-cell">Added</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleFolders.map((folder) => (
              <TableRow key={folder.id}>
                <TableCell>
                  <div className="flex items-start gap-2">
                    <Folder className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <div className="min-w-0 space-y-1">
                      <button type="button" className={`${nameButton} break-words`} onClick={() => openFolder(folder.id)}>
                        {folder.name}
                      </button>
                      <p className="text-xs text-muted-foreground">{itemCount(folder)}</p>
                      {folder.pending_deletion ? <StatusBadge status="PENDING_APPROVAL" label="Deletion pending" /> : null}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden text-muted-foreground sm:table-cell">Folder</TableCell>
                {showAccess ? <TableCell className="hidden text-muted-foreground sm:table-cell">—</TableCell> : null}
                <TableCell className="hidden tabular-nums md:table-cell">{formatDate(folder.created_at)}</TableCell>
                <TableCell className="text-right">{renderFolderActions?.(folder, () => openFolder(folder.id))}</TableCell>
              </TableRow>
            ))}
            {visibleDocuments.map((document) => (
              <TableRow key={document.id}>
                <TableCell>
                  <div className="min-w-0 space-y-1">
                    <button
                      type="button"
                      className={`${nameButton} break-all`}
                      aria-label={`Download ${document.name}`}
                      onClick={() => onOpenDocument(document)}
                    >
                      {document.name}
                    </button>
                    {document.employee_name ? <p className="text-xs text-muted-foreground">{document.employee_name}</p> : null}
                    {isFiltering ? (
                      <p className="text-xs text-muted-foreground">In {locationLabel(locationOf(document))}</p>
                    ) : null}
                    <p className="text-xs text-muted-foreground sm:hidden">
                      {[
                        documentTypeLabel(document.document_type),
                        showAccess && accessLabel(document),
                        formatDate(document.created_at),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {document.onboarding_status ? <StatusBadge status={document.onboarding_status} /> : null}
                    {document.pending_deletion ? <StatusBadge status="PENDING_APPROVAL" label="Deletion pending" /> : null}
                  </div>
                </TableCell>
                <TableCell className="hidden sm:table-cell">{documentTypeLabel(document.document_type)}</TableCell>
                {showAccess ? (
                  <TableCell className="hidden sm:table-cell">
                    <Badge variant={document.access_level === 'public' ? 'info' : 'neutral'}>{accessLabel(document)}</Badge>
                  </TableCell>
                ) : null}
                <TableCell className="hidden tabular-nums md:table-cell">{formatDate(document.created_at)}</TableCell>
                <TableCell className="text-right">{renderDocumentActions?.(document)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataPanel>
    </div>
  );
}
