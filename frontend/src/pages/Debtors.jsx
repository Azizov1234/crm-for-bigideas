import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  FiCheckCircle,
  FiChevronDown,
  FiChevronUp,
  FiClock,
  FiFilter,
  FiLoader,
  FiRefreshCw,
  FiSearch,
  FiSliders,
  FiX,
} from 'react-icons/fi';
import { branchesApi } from '../api/branches.api';
import Modal from '../components/common/Modal';
import { formatCurrency, formatDate, getUserBranchId } from '../api/helpers';
import { groupsApi } from '../api/groups.api';
import { paymentsApi } from '../api/payments.api';
import { studentBillsApi } from '../api/studentBills.api';
import { teachersApi } from '../api/teachers.api';
import { useAuth } from '../hooks/useAuth';

const MONTH_OPTIONS = [
  { value: '', label: 'Barcha oylar' },
  { value: 1, label: 'Yanvar' },
  { value: 2, label: 'Fevral' },
  { value: 3, label: 'Mart' },
  { value: 4, label: 'Aprel' },
  { value: 5, label: 'May' },
  { value: 6, label: 'Iyun' },
  { value: 7, label: 'Iyul' },
  { value: 8, label: 'Avgust' },
  { value: 9, label: 'Sentabr' },
  { value: 10, label: 'Oktabr' },
  { value: 11, label: 'Noyabr' },
  { value: 12, label: 'Dekabr' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'Barchasi' },
  { value: 'OVERDUE', label: "Muddati o'tgan" },
  { value: 'PARTIAL', label: 'Qisman' },
  { value: 'UNPAID', label: "To'lanmagan" },
];

const SORT_BY_OPTIONS = [
  { value: 'debt', label: "Qarz bo'yicha" },
  { value: 'name', label: "Ism bo'yicha" },
  { value: 'month', label: "Oy bo'yicha" },
];

const ORDER_OPTIONS = [
  { value: 'desc', label: 'Kamayish (DESC)' },
  { value: 'asc', label: "O'sish (ASC)" },
];

const getDefaultPaymentDate = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
};

const toNumberOrUndefined = (value) => {
  if (value === '' || value === null || value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const isPositiveInt = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0;
};

const formatStudentShortName = (fullName) => {
  if (!fullName) return '-';
  const normalized = String(fullName).trim().replace(/\s+/g, ' ');
  const parts = normalized.split(' ');
  const firstName = parts[0] ?? '';
  const lastNameInitial = parts[1]?.[0]?.toUpperCase() ?? '';
  const compact = lastNameInitial ? `${firstName} .${lastNameInitial}` : firstName;
  return compact.length <= 16 ? compact : `${compact.slice(0, 13)}...`;
};

const getStatusBadge = (status) => {
  if (status === 'OVERDUE') return 'bg-red-100 text-red-700 border border-red-200';
  if (status === 'PARTIAL') return 'bg-amber-100 text-amber-700 border border-amber-200';
  if (status === 'UNPAID') return 'bg-orange-100 text-orange-700 border border-orange-200';
  if (status === 'PAID') return 'bg-green-100 text-green-700 border border-green-200';
  return 'bg-gray-100 text-gray-700 border border-gray-200';
};

const getStatusLabel = (status) => {
  if (status === 'OVERDUE') return "Muddati o'tgan";
  if (status === 'PARTIAL') return 'Qisman';
  if (status === 'UNPAID') return "To'lanmagan";
  if (status === 'PAID') return "To'langan";
  if (status === 'CANCELLED') return 'Bekor qilingan';
  return status || '-';
};

const monthKey = (year, month) => `${year}-${String(month).padStart(2, '0')}`;

const sortBillsAsc = (left, right) => {
  if (left.year !== right.year) return left.year - right.year;
  return left.month - right.month;
};

const buildDebtorsQuery = (filters) => ({
  page: filters.page,
  limit: filters.limit,
  search: filters.search?.trim() || undefined,
  month: toNumberOrUndefined(filters.month),
  year: toNumberOrUndefined(filters.year),
  groupId: toNumberOrUndefined(filters.groupId),
  teacherId: toNumberOrUndefined(filters.teacherId),
  branchId: toNumberOrUndefined(filters.branchId),
  status: filters.status || undefined,
  sortBy: filters.sortBy || 'debt',
  order: filters.order || 'desc',
});

const buildGroupSummary = (bills = []) => {
  const groupsMap = new Map();
  for (const bill of bills) {
    const groupKey = String(bill.groupId ?? bill.groupName ?? 'unknown');
    const groupName = bill.groupName ?? "Noma'lum guruh";
    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, groupName);
    }
  }
  const groups = [...groupsMap.values()].filter(Boolean);
  if (groups.length === 0) return { allGroups: [], preview: [], extraCount: 0 };
  return {
    allGroups: groups,
    preview: groups.slice(0, 2),
    extraCount: Math.max(0, groups.length - 2),
  };
};

const getStudentIdentity = (student) => {
  const studentId = student?.studentId;
  if (studentId !== null && studentId !== undefined && studentId !== '') {
    return String(studentId);
  }
  return `${student?.studentName ?? 'unknown'}::${student?.phoneNumber ?? ''}`;
};

const getBillIdentity = (bill) => {
  const billId = bill?.billId;
  if (billId !== null && billId !== undefined && billId !== '') {
    return String(billId);
  }
  return `${bill?.groupId ?? bill?.groupName ?? 'unknown'}::${bill?.year ?? ''}-${bill?.month ?? ''}`;
};

const mergeDebtorStudents = (items = []) => {
  const map = new Map();

  for (const student of items) {
    const key = getStudentIdentity(student);
    if (!map.has(key)) {
      map.set(key, {
        ...student,
        bills: [...(student?.bills ?? [])],
      });
      continue;
    }

    const existing = map.get(key);
    const billMap = new Map();
    for (const bill of existing.bills ?? []) {
      billMap.set(getBillIdentity(bill), bill);
    }
    for (const bill of student?.bills ?? []) {
      billMap.set(getBillIdentity(bill), bill);
    }

    existing.bills = [...billMap.values()];
    existing.totalDebt = Number(existing.totalDebt ?? 0) + Number(student.totalDebt ?? 0);

    const existingFirst = existing.firstDebtMonth ?? null;
    const nextFirst = student.firstDebtMonth ?? null;
    if (!existingFirst) {
      existing.firstDebtMonth = nextFirst;
    } else if (nextFirst && nextFirst < existingFirst) {
      existing.firstDebtMonth = nextFirst;
    }
  }

  return [...map.values()];
};

const groupDebtItemsByGroup = (items = []) => {
  const map = new Map();

  for (const item of items) {
    const key = String(item.groupId ?? item.groupName ?? 'unknown');
    if (!map.has(key)) {
      map.set(key, {
        key,
        groupId: item.groupId ?? null,
        groupName: item.groupName ?? "Noma'lum guruh",
        teacherName: item.teacherName || '-',
        totalDebt: 0,
        monthsCount: 0,
        items: [],
      });
    }

    const group = map.get(key);
    group.items.push(item);
    group.totalDebt += Number(item.debt || 0);
  }

  const groups = [...map.values()]
    .map((group) => {
      const sortedItems = [...group.items].sort(sortBillsAsc);
      return {
        ...group,
        items: sortedItems,
        monthsCount: sortedItems.length,
      };
    })
    .sort((a, b) => b.totalDebt - a.totalDebt);

  return groups;
};

const Debtors = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const debtRequestRef = useRef(0);
  const detailCloseTimerRef = useRef(null);
  const detailOpenFrameRef = useRef(null);

  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState({});
  const [expandedMonths, setExpandedMonths] = useState({});

  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => currentYear - 3 + index).map((year) => ({
        value: year,
        label: String(year),
      })),
    [currentYear],
  );

  const [filters, setFilters] = useState({
    search: '',
    month: '',
    year: '',
    groupId: '',
    teacherId: '',
    status: '',
    sortBy: 'debt',
    order: 'desc',
    branchId: '',
    page: 1,
    limit: 12,
  });

  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [generateData, setGenerateData] = useState({
    year: currentYear,
    month: new Date().getMonth() + 1,
    branchId: '',
  });

  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);
  const [paymentData, setPaymentData] = useState({
    amount: '',
    category: 'CASH',
    paymentDate: getDefaultPaymentDate(),
    description: '',
  });

  const [studentDetailState, setStudentDetailState] = useState({
    isOpen: false,
    studentId: null,
    studentName: '',
    phoneNumber: '',
  });
  const [studentDebtData, setStudentDebtData] = useState(null);
  const [studentDebtLoading, setStudentDebtLoading] = useState(false);
  const [studentDebtError, setStudentDebtError] = useState('');
  const [isDetailVisible, setIsDetailVisible] = useState(false);

  const selectedStudentId = Number(studentDetailState.studentId ?? 0);
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const queryParams = useMemo(() => buildDebtorsQuery(filters), [filters]);

  const { data: debtorsData, isLoading: debtorsLoading, isFetching: debtorsFetching } = useQuery({
    queryKey: ['debtors', queryParams],
    queryFn: async () => {
      const response = await studentBillsApi.getDebtors(queryParams);
      return response.data;
    },
    keepPreviousData: true,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });

  const statsQueryParams = useMemo(
    () => ({
      search: queryParams.search,
      month: queryParams.month,
      year: queryParams.year,
      groupId: queryParams.groupId,
      teacherId: queryParams.teacherId,
      branchId: queryParams.branchId,
      status: queryParams.status,
    }),
    [queryParams],
  );

  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ['debtors-stats', statsQueryParams],
    queryFn: async () => {
      const response = await studentBillsApi.getDebtorStats(statsQueryParams);
      return response.data;
    },
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches', 'debtors'],
    queryFn: async () => {
      const response = await branchesApi.getAll();
      return response.data ?? [];
    },
    enabled: isSuperAdmin,
    staleTime: 300_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const selectedBranchId = toNumberOrUndefined(filters.branchId);
  const userBranchId = toNumberOrUndefined(
    user?.branchId ?? user?.branch_id ?? user?.branchID ?? getUserBranchId(),
  );
  const effectiveBranchId = isSuperAdmin ? selectedBranchId : userBranchId;
  const isAllBranchesMode = isSuperAdmin && !selectedBranchId;

  const { data: groups = [] } = useQuery({
    queryKey: ['groups', 'debtors', effectiveBranchId ?? 'all'],
    queryFn: async () => {
      if (effectiveBranchId) {
        const response = await groupsApi.getAll({ branchId: effectiveBranchId });
        return response.data ?? [];
      }

      const allBranchIds = branches
        .map((branch) => Number(branch.id))
        .filter((id) => Number.isInteger(id) && id > 0);

      if (allBranchIds.length === 0) return [];

      const responses = await Promise.all(allBranchIds.map((branchId) => groupsApi.getAll({ branchId })));
      const map = new Map();
      for (const response of responses) {
        for (const group of response.data ?? []) {
          if (!map.has(group.id)) map.set(group.id, group);
        }
      }
      return [...map.values()].sort((a, b) => String(a.name).localeCompare(String(b.name)));
    },
    enabled: !!user && (!!effectiveBranchId || (isSuperAdmin && branches.length > 0)),
    staleTime: 300_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ['teachers', 'debtors', effectiveBranchId ?? 'all'],
    queryFn: async () => {
      if (effectiveBranchId) {
        const response = await teachersApi.getAll({ branchId: effectiveBranchId });
        return response.data ?? [];
      }

      const allBranchIds = branches
        .map((branch) => Number(branch.id))
        .filter((id) => Number.isInteger(id) && id > 0);

      if (allBranchIds.length === 0) return [];

      const responses = await Promise.all(
        allBranchIds.map((branchId) => teachersApi.getAll({ branchId })),
      );
      const map = new Map();
      for (const response of responses) {
        for (const teacher of response.data ?? []) {
          if (!map.has(teacher.id)) map.set(teacher.id, teacher);
        }
      }
      return [...map.values()].sort((a, b) => {
        const left = `${a.firstName ?? ''} ${a.lastName ?? ''}`.trim();
        const right = `${b.firstName ?? ''} ${b.lastName ?? ''}`.trim();
        return left.localeCompare(right);
      });
    },
    enabled: !!user && (!!effectiveBranchId || (isSuperAdmin && branches.length > 0)),
    staleTime: 300_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const debtorStudents = useMemo(() => {
    const items = debtorsData?.items ?? [];
    const mergedStudents = mergeDebtorStudents(items);

    return mergedStudents.map((student) => {
      const sortedBills = [...(student.bills ?? [])].sort(sortBillsAsc);
      const debtBills = sortedBills.filter((bill) => Number(bill.debt ?? 0) > 0);
      const firstBill = debtBills[0] ?? sortedBills[0] ?? null;
      const groupSummary = buildGroupSummary(sortedBills);
      const totalDebt = debtBills.reduce((sum, bill) => sum + Number(bill.debt ?? 0), 0);
      const maxDebt = sortedBills.length > 0
        ? Math.max(...sortedBills.map((bill) => Number(bill.debt ?? 0)), 0)
        : 0;

      return {
        ...student,
        bills: sortedBills,
        totalDebt,
        groupSummary,
        debtMonthsCount: debtBills.length,
        firstDebtMonth: student.firstDebtMonth ?? (firstBill ? monthKey(firstBill.year, firstBill.month) : '-'),
        activeDebt: maxDebt,
      };
    });
  }, [debtorsData]);

  const groupedDetail = useMemo(
    () => groupDebtItemsByGroup(studentDebtData?.debtItems ?? []),
    [studentDebtData],
  );

  useEffect(() => {
    if (!studentDetailState.isOpen) return;
    if (groupedDetail.length === 0) return;

    setExpandedGroups((prev) => {
      const next = {};
      for (const group of groupedDetail) {
        next[group.key] = prev[group.key] ?? true;
      }
      return next;
    });
  }, [groupedDetail, studentDetailState.isOpen]);

  useEffect(() => {
    if (studentDetailState.isOpen) {
      setIsDetailVisible(false);
      if (detailOpenFrameRef.current) {
        cancelAnimationFrame(detailOpenFrameRef.current);
      }
      detailOpenFrameRef.current = requestAnimationFrame(() => {
        setIsDetailVisible(true);
      });
      return;
    }
    setIsDetailVisible(false);
  }, [studentDetailState.isOpen]);

  useEffect(
    () => () => {
      if (detailCloseTimerRef.current) {
        clearTimeout(detailCloseTimerRef.current);
      }
      if (detailOpenFrameRef.current) {
        cancelAnimationFrame(detailOpenFrameRef.current);
      }
    },
    [],
  );

  const totalPages = useMemo(() => {
    const totalItems = debtorsData?.totalItems ?? 0;
    const limit = filters.limit || 20;
    return Math.max(1, Math.ceil(totalItems / limit));
  }, [debtorsData, filters.limit]);

  const getActionableBillForStudent = (student) => {
    const debtBills = (student?.bills ?? [])
      .filter((bill) => Number(bill.debt ?? 0) > 0)
      .sort(sortBillsAsc);
    return debtBills[0] ?? null;
  };

  const openPaymentModal = (billLike) => {
    if (!billLike) {
      toast.error("To'lov uchun qarz yozuvi topilmadi");
      return;
    }

    setSelectedBill(billLike);
    setPaymentData({
      amount: String(billLike.debt ?? ''),
      category: 'CASH',
      paymentDate: getDefaultPaymentDate(),
      description: '',
    });
    setIsPaymentOpen(true);
  };

  const openPaymentFromStudent = (student) => {
    const bill = getActionableBillForStudent(student);
    if (!bill) {
      toast.error("Bu o'quvchi uchun faol qarz topilmadi");
      return;
    }

    openPaymentModal({
      ...bill,
      studentId: student.studentId,
      studentName: student.studentName,
      phoneNumber: student.phoneNumber,
      branchId: student.branchId,
    });
  };

  const openPaymentFromDetailItem = (item) => {
    if (!studentDebtData) return;

    openPaymentModal({
      billId: item.billId,
      studentId: studentDebtData.studentId,
      studentName: studentDebtData.studentName,
      phoneNumber: studentDebtData.phoneNumber,
      groupId: item.groupId,
      groupName: item.groupName,
      year: item.year,
      month: item.month,
      dueDate: item.dueDate,
      amountDue: item.amountDue,
      amountPaid: item.amountPaid,
      debt: item.debt,
      branchId: item.branchId,
      status: item.status,
    });
  };

  const fetchStudentDebtDetails = async (studentId, studentName, phoneNumber) => {
    const requestId = Date.now() + Math.floor(Math.random() * 1000);
    debtRequestRef.current = requestId;
    if (detailCloseTimerRef.current) {
      clearTimeout(detailCloseTimerRef.current);
      detailCloseTimerRef.current = null;
    }

    setStudentDetailState({
      isOpen: true,
      studentId,
      studentName,
      phoneNumber,
    });
    setStudentDebtData(null);
    setStudentDebtError('');
    setStudentDebtLoading(true);
    setExpandedMonths({});

    try {
      const response = await studentBillsApi.getStudentDebtDetails(studentId);
      if (debtRequestRef.current !== requestId) return;

      const payload = response.data;
      if (Number(payload?.studentId) !== Number(studentId)) {
        throw new Error("Talab qilingan o'quvchi bilan javob mos kelmadi");
      }
      setStudentDebtData(payload);
    } catch (error) {
      if (debtRequestRef.current !== requestId) return;
      setStudentDebtError(error.response?.data?.message || error.message || "Qarz ma'lumoti olinmadi");
      setStudentDebtData(null);
    } finally {
      if (debtRequestRef.current === requestId) {
        setStudentDebtLoading(false);
      }
    }
  };

  const openStudentDebtModal = (student) => {
    if (!isPositiveInt(student.studentId)) {
      toast.error("O'quvchi ma'lumoti topilmadi");
      return;
    }
    fetchStudentDebtDetails(Number(student.studentId), student.studentName, student.phoneNumber);
  };

  const closeStudentDebtModal = () => {
    debtRequestRef.current = 0;
    setIsDetailVisible(false);
    if (detailCloseTimerRef.current) {
      clearTimeout(detailCloseTimerRef.current);
    }
    detailCloseTimerRef.current = setTimeout(() => {
      setStudentDetailState({
        isOpen: false,
        studentId: null,
        studentName: '',
        phoneNumber: '',
      });
      setStudentDebtData(null);
      setStudentDebtError('');
      setStudentDebtLoading(false);
      setExpandedGroups({});
      setExpandedMonths({});
      detailCloseTimerRef.current = null;
    }, 240);
  };

  const toggleGroup = (groupKey) => {
    setExpandedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const toggleMonth = (monthUniqueKey) => {
    setExpandedMonths((prev) => ({ ...prev, [monthUniqueKey]: !prev[monthUniqueKey] }));
  };

  const generateMutation = useMutation({
    mutationFn: (payload) => studentBillsApi.generateBills(payload),
    onSuccess: (response) => {
      const data = response?.data ?? {};
      const createdCount = Number(data.createdCount ?? 0);
      const totalCandidates = Number(data.totalCandidates ?? 0);
      const skippedCount = Math.max(0, totalCandidates - createdCount);

      if (totalCandidates === 0) {
        toast('Aktiv o‘quvchi-guruh enrollment topilmadi. Shu sabab 0 ta hisob yaratildi.', {
          icon: 'ℹ️',
        });
      } else if (createdCount === 0) {
        toast('Bu oy uchun hisoblar allaqachon yaratilgan. Yangi yozuv qo‘shilmadi.', {
          icon: 'ℹ️',
        });
      } else if (skippedCount > 0) {
        toast.success(
          `${createdCount} ta yangi hisob yaratildi, ${skippedCount} tasi oldin yaratilgan.`,
        );
      } else {
        toast.success(`${createdCount} ta oylik hisob yaratildi`);
      }

      setIsGenerateOpen(false);
      queryClient.invalidateQueries({ queryKey: ['debtors'] });
      queryClient.invalidateQueries({ queryKey: ['debtors-stats'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Hisoblarni yaratishda xatolik');
    },
  });

  const paymentMutation = useMutation({
    mutationFn: (payload) => paymentsApi.create(payload),
    onSuccess: () => {
      toast.success("To'lov muvaffaqiyatli saqlandi");
      setIsPaymentOpen(false);
      setSelectedBill(null);
      queryClient.invalidateQueries({ queryKey: ['debtors'] });
      queryClient.invalidateQueries({ queryKey: ['debtors-stats'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });

      if (studentDetailState.isOpen && selectedStudentId > 0) {
        fetchStudentDebtDetails(
          selectedStudentId,
          studentDetailState.studentName,
          studentDetailState.phoneNumber,
        );
      }
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "To'lov saqlanmadi");
    },
  });

  const handleResetFilters = () => {
    setFilters({
      search: '',
      month: '',
      year: '',
      groupId: '',
      teacherId: '',
      status: '',
      sortBy: 'debt',
      order: 'desc',
      branchId: '',
      page: 1,
      limit: 12,
    });
  };

  const handlePay = async (event) => {
    event.preventDefault();
    if (!selectedBill) return;

    const amount = Number(paymentData.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("To'lov summasi 0 dan katta bo'lishi kerak");
      return;
    }

    const branchId = Number(selectedBill.branchId);
    if (!Number.isFinite(branchId) || branchId <= 0) {
      toast.error("To'lov uchun filial aniqlanmadi");
      return;
    }

    await paymentMutation.mutateAsync({
      studentId: Number(selectedBill.studentId),
      groupId: Number(selectedBill.groupId),
      billId: Number(selectedBill.billId),
      branchId,
      amount,
      category: paymentData.category,
      status: 'COMPLETED',
      paymentDate: paymentData.paymentDate,
      paymentDueDate: selectedBill.dueDate ? String(selectedBill.dueDate).slice(0, 10) : paymentData.paymentDate,
      description: paymentData.description?.trim() || undefined,
    });
  };

  const handleGenerate = async (event) => {
    event.preventDefault();
    await generateMutation.mutateAsync({
      year: Number(generateData.year),
      month: Number(generateData.month),
      branchId: generateData.branchId ? Number(generateData.branchId) : undefined,
    });
  };

  const mobileFiltersPanel = (
    <div className="md:hidden rounded-xl border border-gray-200 bg-white p-3 mt-3 space-y-3">
      {isSuperAdmin && (
        <select
          value={filters.branchId}
          onChange={(event) =>
            setFilters((prev) => ({
              ...prev,
              branchId: event.target.value,
              groupId: '',
              teacherId: '',
              page: 1,
            }))
          }
          className="w-full px-3 py-2.5 border border-gray-300 rounded-lg"
        >
          <option value="">Barcha filiallar</option>
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      )}

      <div className="grid grid-cols-2 gap-2">
        <select
          value={filters.month}
          onChange={(event) => setFilters((prev) => ({ ...prev, month: event.target.value, page: 1 }))}
          className="px-3 py-2.5 border border-gray-300 rounded-lg"
        >
          {MONTH_OPTIONS.map((option) => (
            <option key={String(option.value || 'all')} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          value={filters.year}
          onChange={(event) => setFilters((prev) => ({ ...prev, year: event.target.value, page: 1 }))}
          className="px-3 py-2.5 border border-gray-300 rounded-lg"
        >
          <option value="">Barcha yillar</option>
          {yearOptions.map((year) => (
            <option key={year.value} value={year.value}>
              {year.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <select
          value={filters.groupId}
          onChange={(event) => setFilters((prev) => ({ ...prev, groupId: event.target.value, page: 1 }))}
          className="px-3 py-2.5 border border-gray-300 rounded-lg"
        >
          <option value="">Barcha guruhlar</option>
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
              {isAllBranchesMode && group.branchName ? ` (${group.branchName})` : ''}
            </option>
          ))}
        </select>

        <select
          value={filters.teacherId}
          onChange={(event) => setFilters((prev) => ({ ...prev, teacherId: event.target.value, page: 1 }))}
          className="px-3 py-2.5 border border-gray-300 rounded-lg"
        >
          <option value="">Barcha ustozlar</option>
          {teachers.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>
              {teacher.firstName} {teacher.lastName}
              {isAllBranchesMode && teacher.branchName ? ` (${teacher.branchName})` : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <select
          value={filters.status}
          onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value, page: 1 }))}
          className="px-3 py-2.5 border border-gray-300 rounded-lg"
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.label} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          value={filters.sortBy}
          onChange={(event) => setFilters((prev) => ({ ...prev, sortBy: event.target.value, page: 1 }))}
          className="px-3 py-2.5 border border-gray-300 rounded-lg"
        >
          {SORT_BY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <select
          value={filters.order}
          onChange={(event) => setFilters((prev) => ({ ...prev, order: event.target.value, page: 1 }))}
          className="px-3 py-2.5 border border-gray-300 rounded-lg"
        >
          {ORDER_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleResetFilters}
          className="cursor-pointer inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-gray-300 hover:bg-gray-100"
        >
          <FiFilter />
          Tozalash
        </button>
      </div>
    </div>
  );

  return (
    <div className="p-4 md:p-6 bg-slate-50 min-h-screen">
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-700 text-white p-5 md:p-6 mb-6 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Qarzdorlar</h1>
            <p className="text-slate-200 mt-1 text-sm md:text-base">
              O'quvchilar qarzini student, guruh va oy kesimida boshqaring
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsGenerateOpen(true)}
            className="cursor-pointer inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-slate-900 bg-white hover:bg-slate-100 transition-all shadow font-semibold"
          >
            <FiRefreshCw className="h-4 w-4" />
            Oylik hisoblarni yaratish
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-red-100 p-5 shadow-sm">
          <p className="text-sm text-gray-500">Jami qarzdorlik</p>
          <p className="text-2xl font-bold text-red-600 mt-2">
            {statsLoading ? '...' : formatCurrency(statsData?.totalDebt ?? 0)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <p className="text-sm text-gray-500">Qarzdor o'quvchilar soni</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">{statsLoading ? '...' : statsData?.debtorsCount ?? 0}</p>
        </div>
        <div className="bg-white rounded-2xl border border-amber-100 p-5 shadow-sm">
          <p className="text-sm text-gray-500">Muddati o'tgan qarzlar</p>
          <p className="text-2xl font-bold text-amber-600 mt-2">{statsLoading ? '...' : statsData?.overdueCount ?? 0}</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <p className="text-sm text-gray-500">Eng eski qarz oyi</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">
            {statsLoading ? '...' : statsData?.oldestDebtMonth ?? '-'}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 mb-5">
        <div className="md:hidden flex items-center gap-2">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value, page: 1 }))}
              placeholder="Ism yoki telefon"
              className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
            className="cursor-pointer inline-flex items-center gap-1 px-3 py-2.5 border border-gray-300 rounded-lg text-sm"
          >
            <FiSliders className="h-4 w-4" />
            Filtr
          </button>
        </div>

        {isMobileFiltersOpen && mobileFiltersPanel}

        <div className="hidden md:grid grid-cols-2 xl:grid-cols-5 gap-3">
          <div className="xl:col-span-2 relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value, page: 1 }))}
              placeholder="Ism yoki telefon bo'yicha qidirish"
              className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg"
            />
          </div>

          {isSuperAdmin && (
            <select
              value={filters.branchId}
              onChange={(event) =>
                setFilters((prev) => ({
                  ...prev,
                  branchId: event.target.value,
                  groupId: '',
                  teacherId: '',
                  page: 1,
                }))
              }
              className="px-3 py-2.5 border border-gray-300 rounded-lg"
            >
              <option value="">Barcha filiallar</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={filters.month}
            onChange={(event) => setFilters((prev) => ({ ...prev, month: event.target.value, page: 1 }))}
            className="px-3 py-2.5 border border-gray-300 rounded-lg"
          >
            {MONTH_OPTIONS.map((option) => (
              <option key={String(option.value || 'all')} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={filters.year}
            onChange={(event) => setFilters((prev) => ({ ...prev, year: event.target.value, page: 1 }))}
            className="px-3 py-2.5 border border-gray-300 rounded-lg"
          >
            <option value="">Barcha yillar</option>
            {yearOptions.map((year) => (
              <option key={year.value} value={year.value}>
                {year.label}
              </option>
            ))}
          </select>

          <select
            value={filters.groupId}
            onChange={(event) => setFilters((prev) => ({ ...prev, groupId: event.target.value, page: 1 }))}
            className="px-3 py-2.5 border border-gray-300 rounded-lg"
          >
            <option value="">Barcha guruhlar</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
                {isAllBranchesMode && group.branchName ? ` (${group.branchName})` : ''}
              </option>
            ))}
          </select>

          <select
            value={filters.teacherId}
            onChange={(event) => setFilters((prev) => ({ ...prev, teacherId: event.target.value, page: 1 }))}
            className="px-3 py-2.5 border border-gray-300 rounded-lg"
          >
            <option value="">Barcha ustozlar</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.firstName} {teacher.lastName}
                {isAllBranchesMode && teacher.branchName ? ` (${teacher.branchName})` : ''}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value, page: 1 }))}
            className="px-3 py-2.5 border border-gray-300 rounded-lg"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.label} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={filters.sortBy}
            onChange={(event) => setFilters((prev) => ({ ...prev, sortBy: event.target.value, page: 1 }))}
            className="px-3 py-2.5 border border-gray-300 rounded-lg"
          >
            {SORT_BY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={filters.order}
            onChange={(event) => setFilters((prev) => ({ ...prev, order: event.target.value, page: 1 }))}
            className="px-3 py-2.5 border border-gray-300 rounded-lg"
          >
            {ORDER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleResetFilters}
            className="cursor-pointer inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-gray-300 hover:bg-gray-100"
          >
            <FiFilter />
            Tozalash
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="lg:hidden">
          {debtorsLoading ? (
            <div className="px-6 py-16 text-center text-gray-500">
              <div className="inline-flex items-center gap-2">
                <FiLoader className="animate-spin" />
                Yuklanmoqda...
              </div>
            </div>
          ) : debtorStudents.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="inline-flex flex-col items-center gap-2 text-gray-500">
                <FiCheckCircle className="h-8 w-8 text-green-500" />
                <p>Qarzdorlar topilmadi</p>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-gray-200 md:divide-y-0 md:grid md:grid-cols-2 md:gap-3 md:p-3">
              {debtorStudents.map((student) => (
                <div key={student.studentId} className="p-4 space-y-3 md:rounded-xl md:border md:border-gray-200">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => openStudentDebtModal(student)}
                        className="cursor-pointer text-left font-semibold text-gray-900 hover:text-blue-700 break-words"
                        title={student.studentName}
                      >
                        {formatStudentShortName(student.studentName)}
                      </button>
                      <p className="text-xs text-gray-500 break-words">{student.studentName}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[11px] text-gray-500">Qarz boshi</p>
                      <p className="text-xs font-semibold text-gray-800">{student.firstDebtMonth ? `${student.firstDebtMonth} dan` : '-'}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-gray-600 break-all">{student.phoneNumber || '-'}</p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-gray-500">Guruhlar</p>
                    <div className="flex flex-wrap gap-1">
                      {student.groupSummary.preview.map((groupName) => (
                        <span key={`${student.studentId}-${groupName}`} className="px-2 py-1 rounded-full text-[11px] bg-blue-50 text-blue-700 border border-blue-100 max-w-full break-words">
                          {groupName}
                        </span>
                      ))}
                      {student.groupSummary.extraCount > 0 && (
                        <span className="px-2 py-1 rounded-full text-[11px] bg-gray-100 text-gray-700 border border-gray-200">
                          +{student.groupSummary.extraCount} ta guruh
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <p className="text-xs text-gray-500">Jami qarz</p>
                      <button
                        type="button"
                        onClick={() => openStudentDebtModal(student)}
                        className="cursor-pointer text-left text-red-700 font-bold hover:underline break-words"
                      >
                        {formatCurrency(student.totalDebt)}
                      </button>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Asosiy qoldiq</p>
                      <p className="text-red-600 font-semibold break-words">{formatCurrency(student.activeDebt)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Qarzdor oylar</p>
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                        {student.debtMonthsCount} ta oy
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openPaymentFromStudent(student)}
                      className="cursor-pointer px-3 py-2 rounded-md bg-blue-600 text-white text-xs hover:bg-blue-700"
                    >
                      To'lov qilish
                    </button>
                    <button
                      type="button"
                      onClick={() => openStudentDebtModal(student)}
                      className="cursor-pointer px-3 py-2 rounded-md bg-gray-100 text-gray-700 text-xs hover:bg-gray-200 inline-flex items-center gap-1"
                    >
                      <FiClock className="h-3.5 w-3.5" />
                      Tafsilot
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="hidden lg:block overflow-x-auto">
          <table className="min-w-[1250px] w-full table-auto">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">O'quvchi</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Telefon</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Guruhlar</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Qarz boshi</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Qarzdor oylar</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Jami qarz</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Asosiy qoldiq</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Amallar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {debtorsLoading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center text-gray-500">
                    <div className="inline-flex items-center gap-2">
                      <FiLoader className="animate-spin" />
                      Yuklanmoqda...
                    </div>
                  </td>
                </tr>
              ) : debtorStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center">
                    <div className="inline-flex flex-col items-center gap-2 text-gray-500">
                      <FiCheckCircle className="h-8 w-8 text-green-500" />
                      <p>Qarzdorlar topilmadi</p>
                    </div>
                  </td>
                </tr>
              ) : (
                debtorStudents.map((student) => (
                  <tr key={student.studentId} className="hover:bg-gray-50">
                    <td className="px-4 py-3 min-w-[170px]">
                      <button
                        type="button"
                        onClick={() => openStudentDebtModal(student)}
                        className="cursor-pointer max-w-[160px] truncate font-semibold text-gray-900 hover:text-blue-700 text-left"
                        title={student.studentName}
                      >
                        {formatStudentShortName(student.studentName)}
                      </button>
                      <div className="text-xs text-gray-500 max-w-[160px] truncate" title={student.studentName}>
                        {student.studentName}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{student.phoneNumber || '-'}</td>
                    <td className="px-4 py-3 min-w-[220px]">
                      <div className="flex flex-wrap gap-1">
                        {student.groupSummary.preview.map((groupName) => (
                          <span key={`${student.studentId}-${groupName}`} className="px-2 py-1 rounded-full text-[11px] bg-blue-50 text-blue-700 border border-blue-100">
                            {groupName}
                          </span>
                        ))}
                        {student.groupSummary.extraCount > 0 && (
                          <span className="px-2 py-1 rounded-full text-[11px] bg-gray-100 text-gray-700 border border-gray-200">
                            +{student.groupSummary.extraCount} ta guruh
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{student.firstDebtMonth || '-'}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                        {student.debtMonthsCount} ta oy
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-red-700 font-semibold">
                      <button
                        type="button"
                        onClick={() => openStudentDebtModal(student)}
                        className="cursor-pointer hover:text-red-800 underline-offset-2 hover:underline"
                      >
                        {formatCurrency(student.totalDebt)}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-sm text-red-600 font-bold">{formatCurrency(student.activeDebt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2 w-[180px]">
                        <button
                          type="button"
                          onClick={() => openPaymentFromStudent(student)}
                          className="cursor-pointer px-2.5 py-1.5 rounded-md bg-blue-600 text-white text-xs hover:bg-blue-700"
                        >
                          To'lov qilish
                        </button>
                        <button
                          type="button"
                          onClick={() => openStudentDebtModal(student)}
                          className="cursor-pointer px-2.5 py-1.5 rounded-md bg-gray-100 text-gray-700 text-xs hover:bg-gray-200 inline-flex items-center gap-1"
                        >
                          <FiClock className="h-3.5 w-3.5" />
                          Tafsilot
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border-t border-gray-200">
          <div className="text-sm text-gray-600">
            {debtorsFetching ? 'Yangilanmoqda...' : `${debtorsData?.totalItems ?? 0} ta yozuv`}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
              className="cursor-pointer px-3 py-1.5 rounded-md border border-gray-300 disabled:opacity-50"
            >
              Oldingi
            </button>
            <span className="text-sm text-gray-600">
              {filters.page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={filters.page >= totalPages}
              onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
              className="cursor-pointer px-3 py-1.5 rounded-md border border-gray-300 disabled:opacity-50"
            >
              Keyingi
            </button>
          </div>
        </div>
      </div>

      <Modal isOpen={isGenerateOpen} onClose={() => setIsGenerateOpen(false)} title="Oylik hisoblarni yaratish">
        <form onSubmit={handleGenerate} className="space-y-4">
          {isSuperAdmin && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Filial</label>
              <select
                value={generateData.branchId}
                onChange={(event) => setGenerateData((prev) => ({ ...prev, branchId: event.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Barcha filiallar</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Yil</label>
              <select
                value={generateData.year}
                onChange={(event) => setGenerateData((prev) => ({ ...prev, year: Number(event.target.value) }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                {yearOptions.map((year) => (
                  <option key={year.value} value={year.value}>
                    {year.value}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Oy</label>
              <select
                value={generateData.month}
                onChange={(event) => setGenerateData((prev) => ({ ...prev, month: Number(event.target.value) }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                {MONTH_OPTIONS.filter((month) => month.value !== '').map((month) => (
                  <option key={month.value} value={month.value}>
                    {month.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-sm text-blue-800">
            Tanlangan oy/yil bo'yicha aktiv enrollmentlar uchun hisoblar yaratiladi.
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsGenerateOpen(false)}
              className="cursor-pointer px-4 py-2 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={generateMutation.isLoading}
              className="cursor-pointer px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {generateMutation.isLoading ? 'Yaratilmoqda...' : 'Yaratish'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isPaymentOpen} onClose={() => setIsPaymentOpen(false)} title="Qarzdorlik uchun to'lov qilish">
        {selectedBill && (
          <form onSubmit={handlePay} className="space-y-4">
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
              <p className="font-medium text-gray-900">{selectedBill.studentName}</p>
              <p className="text-sm text-gray-600">
                {selectedBill.groupName} | {String(selectedBill.month).padStart(2, '0')}.{selectedBill.year}
              </p>
              <p className="text-sm text-red-600 font-semibold mt-1">Qarz: {formatCurrency(selectedBill.debt)}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Summa</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={paymentData.amount}
                onChange={(event) => setPaymentData((prev) => ({ ...prev, amount: event.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">To'lov turi</label>
              <select
                value={paymentData.category}
                onChange={(event) => setPaymentData((prev) => ({ ...prev, category: event.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="CASH">Naqd</option>
                <option value="CARD">Karta</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">To'lov sanasi</label>
              <input
                type="date"
                required
                value={paymentData.paymentDate}
                onChange={(event) => setPaymentData((prev) => ({ ...prev, paymentDate: event.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Izoh</label>
              <textarea
                rows="3"
                value={paymentData.description}
                onChange={(event) => setPaymentData((prev) => ({ ...prev, description: event.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsPaymentOpen(false)}
                className="cursor-pointer px-4 py-2 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={paymentMutation.isLoading}
                className="cursor-pointer px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {paymentMutation.isLoading ? 'Saqlanmoqda...' : "To'lovni saqlash"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {studentDetailState.isOpen && (
        <div className={`fixed inset-0 z-50 transition-opacity duration-300 ${isDetailVisible ? 'opacity-100' : 'opacity-0'}`}>
          <div
            className="absolute inset-0 bg-slate-950/45 backdrop-blur-[3px]"
            onClick={closeStudentDebtModal}
          ></div>
          <div className="absolute inset-0 flex items-center justify-center p-3 sm:p-4">
            <div
              className={`w-full max-w-6xl h-[94vh] sm:h-auto sm:max-h-[86vh] rounded-2xl bg-white shadow-2xl border border-slate-200/80 flex flex-col overflow-hidden transition-all duration-300 ${
                isDetailVisible ? 'translate-y-0 scale-100' : 'translate-y-3 scale-[0.98]'
              }`}
            >
              <div className="sticky top-0 z-10 border-b border-slate-200 bg-gradient-to-r from-white to-slate-50 px-4 py-3 sm:px-5 sm:py-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg sm:text-xl font-bold text-gray-900">
                      {studentDebtData?.studentName || studentDetailState.studentName || "O'quvchi tafsiloti"}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      {studentDebtData?.phoneNumber || studentDetailState.phoneNumber || '-'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeStudentDebtModal}
                    className="cursor-pointer text-slate-500 hover:text-slate-700 hover:bg-slate-100 p-2 rounded-lg transition-colors"
                  >
                    <FiX className="h-6 w-6" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-4">
                {studentDebtLoading ? (
                  <div className="py-8 text-center text-gray-500">
                    <div className="inline-flex items-center gap-2">
                      <FiLoader className="animate-spin" />
                      O'quvchi ma'lumotlari yuklanmoqda...
                    </div>
                  </div>
                ) : studentDebtError ? (
                  <div className="py-8 text-center text-red-600">{studentDebtError}</div>
                ) : !studentDebtData ? (
                  <div className="py-8 text-center text-gray-500">Ma'lumot topilmadi</div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
                      <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                        <p className="text-xs text-gray-500">Jami qarz</p>
                        <p className="text-lg font-bold text-red-600">{formatCurrency(studentDebtData.totalDebt ?? 0)}</p>
                      </div>
                      <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                        <p className="text-xs text-gray-500">Qarz boshlangan oy</p>
                        <p className="text-sm font-semibold text-gray-900">{studentDebtData.firstDebtMonth || '-'}</p>
                      </div>
                      <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                        <p className="text-xs text-gray-500">Qarzdor oylar soni</p>
                        <p className="text-lg font-bold text-gray-900">{studentDebtData.unpaidMonthsCount ?? 0}</p>
                      </div>
                      <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                        <p className="text-xs text-gray-500">Guruhlar soni</p>
                        <p className="text-lg font-bold text-gray-900">{groupedDetail.length}</p>
                      </div>
                    </div>

                    {groupedDetail.length === 0 ? (
                      <div className="py-8 text-center text-gray-500">
                        <FiCheckCircle className="mx-auto h-8 w-8 text-green-500 mb-2" />
                        Bu o'quvchida hozircha qarz yo'q
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {groupedDetail.map((group) => {
                          const isGroupOpen = !!expandedGroups[group.key];
                          return (
                            <div key={group.key} className="rounded-xl border border-gray-200 bg-white overflow-hidden">
                              <button
                                type="button"
                                onClick={() => toggleGroup(group.key)}
                                className="cursor-pointer w-full px-4 py-2.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-3 text-left"
                              >
                                <div>
                                  <p className="font-semibold text-gray-900 break-words">{group.groupName}</p>
                                  <p className="text-xs text-gray-600 mt-1">
                                    Ustoz: {group.teacherName || '-'} | Oylar: {group.monthsCount}
                                  </p>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="text-sm font-bold text-red-600">{formatCurrency(group.totalDebt)}</span>
                                  {isGroupOpen ? <FiChevronUp className="h-4 w-4 text-gray-500" /> : <FiChevronDown className="h-4 w-4 text-gray-500" />}
                                </div>
                              </button>

                              {isGroupOpen && (
                                <div className="p-2.5 space-y-2">
                                  {group.items.map((item, itemIndex) => {
                                    const monthItemKey = `${group.key}-${item.billId ?? `${item.year}-${item.month}-${itemIndex}`}`;
                                    const isMonthOpen = !!expandedMonths[monthItemKey];
                                    return (
                                      <div key={monthItemKey} className="rounded-lg border border-gray-200 bg-white">
                                        <button
                                          type="button"
                                          onClick={() => toggleMonth(monthItemKey)}
                                          className="cursor-pointer w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left"
                                        >
                                          <div>
                                            <p className="text-sm font-semibold text-gray-900">
                                              {String(item.month).padStart(2, '0')}.{item.year}
                                            </p>
                                            <p className="text-xs text-gray-500 mt-1">
                                              Qoldiq: <span className="text-red-600 font-semibold">{formatCurrency(item.debt)}</span>
                                            </p>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-[11px] font-semibold ${getStatusBadge(item.status)}`}>
                                              {getStatusLabel(item.status)}
                                            </span>
                                            {isMonthOpen ? <FiChevronUp className="h-4 w-4 text-gray-500" /> : <FiChevronDown className="h-4 w-4 text-gray-500" />}
                                          </div>
                                        </button>

                                        {isMonthOpen && (
                                          <div className="px-3 pb-3">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-sm">
                                              <div>
                                                <p className="text-xs text-gray-500">Muddat</p>
                                                <p className="text-gray-800">{item.dueDate ? formatDate(item.dueDate) : '-'}</p>
                                              </div>
                                              <div>
                                                <p className="text-xs text-gray-500">Kerak</p>
                                                <p className="text-gray-800">{formatCurrency(item.amountDue)}</p>
                                              </div>
                                              <div>
                                                <p className="text-xs text-gray-500">To'langan</p>
                                                <p className="text-green-600 font-semibold">{formatCurrency(item.amountPaid)}</p>
                                              </div>
                                              <div>
                                                <p className="text-xs text-gray-500">Qoldiq</p>
                                                <p className="text-red-600 font-bold">{formatCurrency(item.debt)}</p>
                                              </div>
                                            </div>

                                            {Number(item.debt ?? 0) > 0 && (
                                              <div className="pt-3">
                                                <button
                                                  type="button"
                                                  onClick={() => openPaymentFromDetailItem(item)}
                                                  className="cursor-pointer px-3 py-2 rounded-md bg-blue-600 text-white text-xs hover:bg-blue-700"
                                                >
                                                  To'lov qilish
                                                </button>
                                              </div>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {debtorsFetching && !debtorsLoading && (
        <div className="fixed bottom-5 right-5 z-40 bg-gray-900 text-white px-3 py-2 rounded-lg shadow-lg text-xs inline-flex items-center gap-2">
          <FiClock className="h-4 w-4" />
          Ma'lumot yangilanmoqda...
        </div>
      )}
    </div>
  );
};

export default Debtors;
