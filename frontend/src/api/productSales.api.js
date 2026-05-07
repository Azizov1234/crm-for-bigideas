import api from './axios';
import { getUserBranchId } from './helpers';

const resolveBranchId = (value) => {
  if (value !== undefined && value !== null && value !== '') {
    return value;
  }
  return getUserBranchId();
};

export const productSalesApi = {
  getAll: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/product-sales', { params: { ...params, branchId } });
  },
  getById: (id) => api.get(`/product-sales/${id}`),
  create: (saleData) => {
    const branchId = resolveBranchId(saleData.branchId);
    return api.post('/product-sales', { ...saleData, branchId });
  },
  update: (id, saleData) => {
    const branchId = resolveBranchId(saleData.branchId);
    return api.put(`/product-sales/${id}`, { ...saleData, branchId });
  },
  delete: (id) => api.delete(`/product-sales/${id}`),
  getByCategory: (category, params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/product-sales/by-category', { params: { ...params, category, branchId } });
  },
  getByStudent: (studentId) => {
    return api.get(`/product-sales/by-student/${studentId}`);
  },
  getByDateRange: (startDate, endDate, params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/product-sales/by-date-range', {
      params: { ...params, startDate, endDate, branchId },
    });
  },
  getSummary: (year, month, params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/product-sales/summary', { params: { ...params, year, month, branchId } });
  },
  getCategorySummary: (params = {}) => {
    const branchId = resolveBranchId(params.branchId);
    return api.get('/product-sales/category-summary', { params: { ...params, branchId } });
  }
};
