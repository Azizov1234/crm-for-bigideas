import api from './axios';
import { getUserBranchId } from './helpers';

const resolveBranchId = (value) => {
  if (value !== undefined && value !== null && value !== '') {
    return value;
  }
  return getUserBranchId();
};

export const teachersApi = {
  getAll: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/teachers', { params: { ...params, branchId } });
  },
  getById: (id) => api.get(`/teachers/${id}`),
  create: (teacherData) => {
    const branchId = getUserBranchId();
    return api.post('/teachers', { ...teacherData, branchId });
  },
  update: (id, teacherData) => {
    const branchId = getUserBranchId();
    return api.put(`/teachers/${id}`, { ...teacherData, branchId });
  },
  delete: (id) => api.delete(`/teachers/${id}`),
  search: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/teachers/search', { params: { ...params, branchId } });
  },
  searchCompat: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/teachers/search/list', { params: { ...params, branchId } });
  },
  getBySalaryType: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/teachers/by-salary-type', { params: { ...params, branchId } });
  },
};
