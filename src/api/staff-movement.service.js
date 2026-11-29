import { apiClient } from './apiClient';
const root = '/v1/staff-movement';
const data = (p) => p.then((response) => response.data);
export const movements = {
  options: () => data(apiClient.get(root + '/requests/options')),
  list: (params) => data(apiClient.get(root + '/requests', { params })),
  get: (id) => data(apiClient.get(root + '/requests/' + id)),
  create: (body) => data(apiClient.post(root + '/requests', body)),
  edit: (id, revision, form, draftFields = {}) => data(apiClient.patch(root + '/requests/' + id, { revision, form, ...draftFields })),
  act: (id, body) => data(apiClient.post(root + '/requests/' + id + '/actions', body)),
  config: (method, path, body) => data(apiClient.request(method, root + '/configuration/' + path, body)),
};
