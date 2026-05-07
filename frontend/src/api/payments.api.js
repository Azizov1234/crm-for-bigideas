import api from './axios';
import { getUserBranchId } from './helpers';

const resolveBranchId = (value) => {
  if (value !== undefined && value !== null && value !== '') {
    return value;
  }
  return getUserBranchId();
};

export const paymentsApi = {
  getAll: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/payments', { params: { ...params, branchId } });
  },
  getById: (id) => api.get(`/payments/${id}`),
  create: (paymentData) => {
    const branchId = resolveBranchId(paymentData?.branchId);
    return api.post('/payments', { ...paymentData, branchId });
  },
  update: (id, paymentData) => {
    return api.put(`/payments/${id}`, paymentData);
  },
  delete: (id) => api.delete(`/payments/${id}`),
  getUnpaid: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/payments/unpaid', { params: { ...params, branchId } });
  },
  getByStudent: (studentId, params = {}) => {
    return api.get(`/payments/student/${studentId}`, { params });
  },
  search: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/payments/search', { params: { ...params, branchId } });
  },
  getRecent: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/payments/recent', { params: { ...params, branchId } });
  },
  getByMonth: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/payments/by-month', { params: { ...params, branchId } });
  },
  getByDateRange: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/payments/by-date-range', { params: { ...params, branchId } });
  },
  getByCategory: (category, params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/payments/by-category', { params: { ...params, category, branchId } });
  },
  getByCategoryAndMonth: (category, year, month, params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/payments/by-category-and-month', {
      params: { ...params, category, year, month, branchId },
    });
  },
};
