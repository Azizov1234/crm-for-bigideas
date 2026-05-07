import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { reportsApi } from '../api/reports.api';
import { branchesApi } from '../api/branches.api';
import { paymentsApi } from '../api/payments.api';
import { productSalesApi } from '../api/productSales.api';
import { useAuth } from '../hooks/useAuth';
import { getUserBranchId } from '../api/helpers';
import { FiDollarSign, FiTrendingUp, FiTrendingDown, FiCalendar, FiMapPin, FiCreditCard, FiShoppingBag } from 'react-icons/fi';

const Reports = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('financial'); // financial, payments, expenses, product-sales

  // Date Range Filters
  const [startDate, setStartDate] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  const userBranchId = useMemo(() => {
    const fromContext = user?.branchId ?? user?.branch_id ?? user?.branchID;
    if (fromContext !== undefined && fromContext !== null && fromContext !== '') {
      const parsed = Number(fromContext);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    }

    const fallback = getUserBranchId();
    const parsed = Number(fallback);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [user]);

  // Branch selection only for Super Admin; Admin branch comes from auth user
  const [selectedBranchId, setSelectedBranchId] = useState('');

  useEffect(() => {
    if (user?.role !== 'SUPER_ADMIN' && userBranchId) {
      setSelectedBranchId(String(userBranchId));
    }
  }, [user?.role, userBranchId]);

  const selectedBranchIdNum = useMemo(() => {
    const parsed = Number(selectedBranchId);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [selectedBranchId]);

  const effectiveBranchId = user?.role === 'SUPER_ADMIN' ? selectedBranchIdNum : userBranchId;

  // Fetch Branches for Super Admin
  const { data: branches } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const response = await branchesApi.getAll();
      return response.data;
    },
    enabled: user?.role === 'SUPER_ADMIN',
  });

  const { data: reportData, isLoading: loading } = useQuery({
    queryKey: ['reports', activeTab, startDate, endDate, effectiveBranchId],
    queryFn: async () => {
      if (user?.role === 'SUPER_ADMIN' && !effectiveBranchId) return null;

      const params = {
        startDate,
        endDate,
        ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
      };
      let response;

      if (activeTab === 'financial') {
        const financialRes = await reportsApi.getFinancialSummaryRange(params);
        const data = financialRes.data || {};
        return {
          ...data,
          productSalesIncome: data.productSales || 0,
        };
      } else if (activeTab === 'payments') {
        const paymentsRes = await paymentsApi.getByDateRange(params);
        const payments = paymentsRes.data || [];

        const completedPayments = payments.filter((payment) => payment.status === 'COMPLETED');
        const total = completedPayments.reduce((sum, payment) => sum + payment.amount, 0);
        const cash = completedPayments
          .filter((payment) => payment.category === 'CASH')
          .reduce((sum, payment) => sum + payment.amount, 0);
        const card = completedPayments
          .filter((payment) => payment.category === 'CARD')
          .reduce((sum, payment) => sum + payment.amount, 0);

        return {
            totalPayments: total,
            cashTotal: cash,
            cardTotal: card,
            completedCount: completedPayments.length,
            pendingCount: payments.filter((payment) => payment.status === 'PENDING').length,
            failedCount: payments.filter((payment) => payment.status === 'FAILED').length,
            paymentsList: completedPayments
        };
      } else if (activeTab === 'expenses') {
        response = await reportsApi.getExpensesByRange(params);
        return response?.data;
      } else if (activeTab === 'product-sales') {
        const productSalesRes = await productSalesApi.getByDateRange(
          startDate,
          endDate,
          effectiveBranchId ? { branchId: effectiveBranchId } : {},
        );
        const sales = productSalesRes.data || [];

        const total = sales.reduce((sum, s) => sum + s.totalAmount, 0);
        const byCategory = sales.reduce((acc, s) => {
          acc[s.category] = (acc[s.category] || 0) + s.totalAmount;
          return acc;
        }, {});

        return {
          totalSales: total,
          byCategory,
          salesList: sales
        };
      }

      return null;
    },
    enabled: !!startDate && !!endDate && !!effectiveBranchId,
  });

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Hisobotlar</h1>
        <p className="text-gray-600 mt-1">Moliya, to'lovlar, xarajatlar va tushumlar tahlili</p>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6 flex flex-col gap-4">

        {/* Branch Selector for Super Admin */}
        {user?.role === 'SUPER_ADMIN' && (
          <div className="flex items-center gap-2 w-full md:w-1/3">
             <div className="relative w-full">
                <FiMapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <select
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="cursor-pointer pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm w-full outline-none focus:ring-2 focus:ring-blue-500 appearance-none bg-white"
                >
                  <option value="">Filialni tanlang</option>
                  {branches?.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
             </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex gap-2 bg-gray-100 p-1 rounded-lg w-full md:w-auto overflow-x-auto">
            {['financial', 'payments', 'expenses', 'product-sales'].map((tab) => (
                <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`cursor-pointer px-4 py-2 rounded-md text-sm font-medium transition-all whitespace-nowrap ${
                    activeTab === tab
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
                >
                {tab === 'financial' && 'Moliya'}
                {tab === 'payments' && 'To\'lovlar'}
                {tab === 'expenses' && 'Xarajatlar'}
                {tab === 'product-sales' && 'Tushumlar'}
                </button>
            ))}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2 w-full md:w-auto">
            <div className="relative w-full sm:w-auto flex-1 md:flex-none">
                <FiCalendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className=" cursor-pointer pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm w-full outline-none focus:ring-2 focus:ring-blue-500"
                />
            </div>
            <span className="text-gray-400 hidden sm:block">-</span>
            <div className="relative w-full sm:w-auto flex-1 md:flex-none">
                <FiCalendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="cursor-pointer pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm w-full outline-none focus:ring-2 focus:ring-blue-500"
                />
            </div>
            </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="text-center py-12 text-gray-500">Yuklanmoqda...</div>
      ) : !reportData && user?.role === 'SUPER_ADMIN' && !selectedBranchIdNum ? (
          <div className="text-center py-12 text-gray-500">Hisobotlarni ko'rish uchun filialni tanlang</div>
      ) : !reportData ? (
          <div className="text-center py-12 text-gray-500">Ma'lumot topilmadi</div>
      ) : (
        <div className="space-y-6">
          {activeTab === 'financial' && (
            <FinancialReport data={reportData} />
          )}
          {activeTab === 'payments' && (
            <PaymentsReport data={reportData} />
          )}
          {activeTab === 'expenses' && (
            <ExpensesReport data={reportData} />
          )}
          {activeTab === 'product-sales' && (
            <ProductSalesReport data={reportData} />
          )}
        </div>
      )}
    </div>
  );
};

const FinancialReport = ({ data }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-gray-500 font-medium">Jami Kirim</h3>
          <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
            <FiTrendingUp className="text-green-600" />
          </div>
        </div>
        <p className="text-2xl font-bold text-gray-900">{data.totalIncome?.toLocaleString() || 0} UZS</p>
        <p className="text-sm text-gray-500 mt-2">To'lovlar va Tushumlar</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-gray-500 font-medium">Qo'shimcha Tushumlar</h3>
          <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
            <FiShoppingBag className="text-yellow-600" />
          </div>
        </div>
        <p className="text-2xl font-bold text-gray-900">{data.productSalesIncome?.toLocaleString() || 0} UZS</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
         <div className="flex items-center justify-between mb-4">
          <h3 className="text-gray-500 font-medium">Jami Chiqim</h3>
          <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
            <FiTrendingDown className="text-red-600" />
          </div>
        </div>
        <p className="text-2xl font-bold text-gray-900">{data.totalExpenses?.toLocaleString() || 0} UZS</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
         <div className="flex items-center justify-between mb-4">
          <h3 className="text-gray-500 font-medium">Sof Foyda</h3>
          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
            <FiDollarSign className="text-blue-600" />
          </div>
        </div>
        <p className={`text-2xl font-bold ${data.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          {data.netProfit?.toLocaleString() || 0} UZS
        </p>
      </div>
    </div>
  );
};

const PaymentsReport = ({ data }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-gray-500 font-medium">Jami To'lovlar</h3>
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                    <FiTrendingUp className="text-green-600" />
                </div>
            </div>
            <p className="text-2xl font-bold text-green-600">{data.totalPayments?.toLocaleString() || 0} UZS</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-gray-500 font-medium">Naqd Pul</h3>
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                    <FiDollarSign className="text-blue-600" />
                </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">{data.cashTotal?.toLocaleString() || 0} UZS</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-gray-500 font-medium">Karta Orqali</h3>
                <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                    <FiCreditCard className="text-purple-600" />
                </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">{data.cardTotal?.toLocaleString() || 0} UZS</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-gray-500 font-medium">Statuslar</h3>
                <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                    <FiCreditCard className="text-gray-600" />
                </div>
            </div>
            <p className="text-sm text-gray-700">Completed: {data.completedCount || 0}</p>
            <p className="text-sm text-amber-600 mt-1">Pending: {data.pendingCount || 0}</p>
            <p className="text-sm text-red-600 mt-1">Failed: {data.failedCount || 0}</p>
        </div>
    </div>
  );
};

const ExpensesReport = ({ data }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-gray-500 font-medium mb-2">Doimiy Xarajatlar</h3>
            <p className="text-xl font-bold text-gray-900">{data.regularExpenses?.toLocaleString() || 0} UZS</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-gray-500 font-medium mb-2">Oylik To'lovlar (Ish haqi)</h3>
            <p className="text-xl font-bold text-gray-900">{data.salaryExpenses?.toLocaleString() || 0} UZS</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-gray-500 font-medium mb-2">Jami Xarajatlar</h3>
            <p className="text-xl font-bold text-red-600">{data.totalExpenses?.toLocaleString() || 0} UZS</p>
        </div>
    </div>
  );
};

const ProductSalesReport = ({ data }) => {
  const categories = [
    { value: 'BOOK', label: 'Kitoblar' },
    { value: 'PEN', label: 'Qalamlar' },
    { value: 'NOTEBOOK', label: 'Daftarlar' },
    { value: 'STATIONERY', label: 'Kantselyariya' },
    { value: 'UNIFORM', label: 'Forma' },
    { value: 'OTHER', label: 'Boshqa' }
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-gray-500 font-medium">Jami Tushum</h3>
          <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
            <FiShoppingBag className="text-yellow-600" />
          </div>
        </div>
        <p className="text-2xl font-bold text-gray-900">{data.totalSales?.toLocaleString() || 0} UZS</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => (
          <div key={cat.value} className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
            <h3 className="text-gray-500 font-medium mb-2">{cat.label}</h3>
            <p className="text-lg font-bold text-gray-900">
              {(data.byCategory[cat.value] || 0).toLocaleString()} UZS
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Reports;
