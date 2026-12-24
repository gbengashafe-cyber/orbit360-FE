import { documentService, onboardingService } from '@/api';

export const DOCUMENT_TYPES = [
  { value: 'contract', label: 'Contract' },
  { value: 'policy', label: 'Policy' },
  { value: 'memo', label: 'Memo' },
  { value: 'performance_review', label: 'Performance review' },
  { value: 'other', label: 'Other' },
];

const TYPE_LABELS = Object.fromEntries(DOCUMENT_TYPES.map(({ value, label }) => [value, label]));

export const documentTypeLabel = (type) => {
  if (TYPE_LABELS[type]) return TYPE_LABELS[type];
  const words = String(type || 'other').replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const isOnboardingDocument = (document) => document.source === 'onboarding';

const isExternalLink = (document) => /^https?:\/\//i.test(document.file_url || '');

const flattenFolders = (tree) => tree.flatMap(({ children = [], ...folder }) => [folder, ...flattenFolders(children)]);

/** Every folder the user may see (flat), and every document they may open. */
export const loadDocumentLibrary = async () => {
  const [folders, documents] = await Promise.all([documentService.getFolderTree(), documentService.getDocuments()]);
  return { folders: flattenFolders(folders?.data ?? []), documents: documents?.data ?? [] };
};

// A failed file request returns its JSON error as a Blob.
const readError = async (error) => {
  if (!(error instanceof Blob)) return error;
  try {
    return JSON.parse(await error.text());
  } catch {
    return {};
  }
};

const fileNameFor = (document) => {
  const extension = document.file_url?.match(/\.[a-z0-9]{1,15}$/i)?.[0] ?? '';
  return document.name.toLowerCase().endsWith(extension.toLowerCase()) ? document.name : `${document.name}${extension}`;
};

/** Files are always fetched through the authorized API; only legacy external links open directly. */
export const openDocument = async (document) => {
  if (isExternalLink(document)) {
    window.open(document.file_url, '_blank', 'noopener,noreferrer');
    return;
  }
  let blob;
  try {
    blob = isOnboardingDocument(document)
      ? await onboardingService.downloadOnboarding(document.onboarding_id)
      : await documentService.downloadDocument(document.id);
  } catch (error) {
    throw await readError(error);
  }
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement('a');
  link.href = url;
  link.download = fileNameFor(document);
  link.click();
  URL.revokeObjectURL(url);
};
