import api from './axios';
import { getUserBranchId } from './helpers';

const cleanParams = (params = {}) =>
  Object.entries(params).reduce((acc, [key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      acc[key] = value;
    }
    return acc;
  }, {});

export const studentBillsApi = {
  getDebtors: (params = {}) => {
    const branchId = getUserBranchId();
    return api.get('/student-bills/debtors', {
      params: cleanParams({
        ...params,
        branchId: params?.branchId ?? branchId ?? undefined,
      }),
    });
  },

  getDebtorStats: (params = {}) => {
    const branchId = getUserBranchId();
    return api.get('/student-bills/stats', {
      params: cleanParams({
        ...params,
        branchId: params?.branchId ?? branchId ?? undefined,
      }),
    });
  },

  generateBills: (payload) => {
    const branchId = getUserBranchId();
    return api.post(
      '/student-bills/generate',
      cleanParams({
        ...payload,
        branchId: payload?.branchId ?? branchId ?? undefined,
      }),
    );
  },

  getStudentHistory: (studentId) => api.get(`/student-bills/student/${studentId}/history`),

  getStudentDebtDetails: (studentId) => api.get(`/student-bills/student/${studentId}/debts`),

  updateBill: (billId, payload) => api.put(`/student-bills/${billId}`, payload),
};

