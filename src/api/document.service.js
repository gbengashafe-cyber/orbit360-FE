import { apiClient } from './apiClient';
import { apiRoutes } from './apiRoutes';

export const documentService = {
  getDocuments: () => apiClient.get(apiRoutes.GetDocuments),
  getFolderTree: () => apiClient.get(`${apiRoutes.GetFolders}?hierarchy=true`),
  createDocument: (formData) => apiClient.post(apiRoutes.CreateDocument, formData),
  updateDocument: (id, changes) => apiClient.put(apiRoutes.UpdateDocument(id), changes),
  downloadDocument: (id) => apiClient.get(`${apiRoutes.GetDocumentById(id)}/content`, { responseType: 'blob' }),
  createFolder: (data) => apiClient.post(apiRoutes.CreateFolder, data),

  // Deleting only submits a request; a different authorized reviewer decides it.
  requestDocumentDeletion: (id, requesterComment) =>
    apiClient.delete(apiRoutes.DeleteDocument(id), { data: { requesterComment } }),
  requestFolderDeletion: (id, requesterComment) => apiClient.delete(apiRoutes.DeleteFolder(id), { data: { requesterComment } }),
  getPendingDeletions: (page = 1, rows = 25) =>
    apiClient.get(`${apiRoutes.hrDocumentDeletionRequests.pending}?page=${page}&rows=${rows}`),
  approveDeletion: (id) => apiClient.post(apiRoutes.hrDocumentDeletionRequests.approve(id), {}),
  rejectDeletion: (id, reviewerComment) => apiClient.post(apiRoutes.hrDocumentDeletionRequests.reject(id), { reviewerComment }),
};
