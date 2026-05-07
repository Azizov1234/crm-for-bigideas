const { config: loadEnv } = require('dotenv');
const { resolve } = require('path');

const envPaths = [
  resolve(process.cwd(), '.env'),
  resolve(process.cwd(), 'backend-nest/.env'),
  resolve(__dirname, '../.env'),
];

for (const envPath of envPaths) {
  loadEnv({ path: envPath, override: true });
}

const ensureApiBase = () => {
  const appBase = (process.env.APP_BASE_URL || 'http://localhost:8080').trim().replace(/\/+$/, '');
  if (appBase.endsWith('/api')) {
    return appBase;
  }
  return `${appBase}/api`;
};

const API_BASE = ensureApiBase();

function createPhone(seed) {
  const suffix = String(seed).replace(/\D/g, '').slice(-7).padStart(7, '0');
  return `+99890${suffix}`;
}

function buildUrl(path, query) {
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path;
  const url = new URL(`${API_BASE.replace(/\/+$/, '')}/${normalizedPath}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

async function http(method, path, options = {}) {
  const { token, query, body, expectedStatus = [200, 201] } = options;
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (error) {
    data = text;
  }

  if (!expectedStatus.includes(response.status)) {
    const error = new Error(
      `[${method}] ${path} failed: ${response.status} ${response.statusText} :: ${JSON.stringify(data)}`,
    );
    error.response = data;
    throw error;
  }

  return data;
}

async function main() {
  const superAdminUsername = (process.env.SUPER_ADMIN_USERNAME || 'superadmin').trim();
  const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD || 'superadmin123';
  const adminUsername = process.env.SMOKE_ADMIN_USERNAME || 'admin_main';
  const adminPassword = process.env.SMOKE_ADMIN_PASSWORD || 'admin_main_123';
  const now = Date.now();
  const today = new Date();
  const currentYear = today.getUTCFullYear();
  const currentMonth = today.getUTCMonth() + 1;
  const paymentDate = `${currentYear}-${String(currentMonth).padStart(2, '0')}-10`;
  const dueDate = `${currentYear}-${String(currentMonth).padStart(2, '0')}-15`;
  const attendanceDate = `${currentYear}-${String(currentMonth).padStart(2, '0')}-20`;

  console.log(`Using API base: ${API_BASE}`);

  const superLogin = await http('POST', '/auth/login', {
    body: {
      username: superAdminUsername,
      password: superAdminPassword,
    },
  });
  console.log('OK: POST /auth/login (superadmin)');

  const superRefresh = await http('POST', '/auth/refresh', {
    body: { refreshToken: superLogin.refreshToken },
  });
  console.log('OK: POST /auth/refresh');

  const superToken = superRefresh.accessToken || superLogin.accessToken;
  const branches = await http('GET', '/branches', { token: superToken, expectedStatus: [200] });
  const mainBranch = Array.isArray(branches)
    ? branches.find((branch) => String(branch.name || '').toLowerCase().includes('main')) || branches[0]
    : null;
  if (!mainBranch?.id) {
    throw new Error('Branch not found. Seed data required.');
  }

  const newBranch = await http('POST', '/branches', {
    token: superToken,
    body: {
      name: `Smoke Branch ${now}`,
      address: `Smoke Address ${now}`,
    },
  });
  console.log('OK: POST /branches');

  await http('POST', '/users', {
    token: superToken,
    body: {
      username: `smoke_admin_${now}`,
      password: 'smoke_admin_123',
      role: 'ADMIN',
      branchId: Number(newBranch.id),
    },
  });
  console.log('OK: POST /users');

  const adminLogin = await http('POST', '/auth/login', {
    body: {
      username: adminUsername,
      password: adminPassword,
    },
  });
  console.log(`OK: POST /auth/login (${adminUsername})`);

  const adminToken = adminLogin.accessToken;
  const adminBranchId = Number(adminLogin.branchId || mainBranch.id);
  if (!adminBranchId) {
    throw new Error('Admin branchId not resolved');
  }

  const teacher = await http('POST', '/teachers', {
    token: adminToken,
    body: {
      firstName: 'Smoke',
      lastName: `Teacher${now}`,
      phoneNumber: createPhone(now),
      branchId: adminBranchId,
    },
  });
  console.log('OK: POST /teachers');

  const student = await http('POST', '/students', {
    token: adminToken,
    body: {
      firstName: 'Smoke',
      lastName: `Student${now}`,
      phoneNumber: createPhone(now + 1),
      parentPhoneNumber: createPhone(now + 2),
      paymentDayOfMonth: 12,
      branchId: adminBranchId,
    },
  });
  console.log('OK: POST /students');

  const group = await http('POST', '/groups', {
    token: adminToken,
    body: {
      name: `Smoke Group ${now}`,
      description: 'Smoke test group',
      teacherId: Number(teacher.id),
      branchId: adminBranchId,
      startTime: '10:00',
      endTime: '11:30',
      daysOfWeek: ['MONDAY', 'WEDNESDAY'],
    },
  });
  console.log('OK: POST /groups');

  await http('POST', '/enrollments', {
    token: adminToken,
    body: {
      studentId: Number(student.id),
      groupId: Number(group.id),
      tuitionFee: 850000,
      teacherSalaryAmount: 250000,
    },
  });
  console.log('OK: POST /enrollments');

  await http('POST', '/student-bills/generate', {
    token: adminToken,
    body: {
      year: currentYear,
      month: currentMonth,
      branchId: adminBranchId,
    },
  });
  console.log('OK: POST /student-bills/generate');

  const debtors = await http('GET', '/student-bills/debtors', {
    token: adminToken,
    expectedStatus: [200],
    query: {
      branchId: adminBranchId,
      search: 'Smoke Student',
      year: currentYear,
      month: currentMonth,
      page: 1,
      limit: 20,
    },
  });

  let billId;
  if (debtors?.items?.length) {
    const item = debtors.items.find((x) => Number(x.studentId) === Number(student.id));
    billId = item?.bills?.[0]?.billId;
  }

  const paymentBody = {
    studentId: Number(student.id),
    groupId: Number(group.id),
    branchId: adminBranchId,
    amount: 350000,
    category: 'CASH',
    status: 'COMPLETED',
    paymentDate,
    paymentDueDate: dueDate,
    description: `Smoke payment ${now}`,
  };
  if (billId) {
    paymentBody.billId = Number(billId);
  }

  await http('POST', '/payments', {
    token: adminToken,
    body: paymentBody,
  });
  console.log('OK: POST /payments');

  await http('POST', '/expenses', {
    token: adminToken,
    body: {
      description: `Smoke expense ${now}`,
      amount: 245000,
      category: 'SUPPLIES',
      branchId: adminBranchId,
    },
  });
  console.log('OK: POST /expenses');

  await http('POST', '/product-sales', {
    token: adminToken,
    body: {
      productName: 'Smoke product',
      description: `Smoke sale ${now}`,
      quantity: 2,
      unitPrice: 50000,
      category: 'BOOK',
      branchId: adminBranchId,
      studentId: Number(student.id),
    },
  });
  console.log('OK: POST /product-sales');

  await http('POST', '/teacher-salaries/payments', {
    token: adminToken,
    body: {
      teacherId: Number(teacher.id),
      year: currentYear,
      month: currentMonth,
      amount: 350000,
      description: `Smoke salary ${now}`,
      branchId: adminBranchId,
    },
  });
  console.log('OK: POST /teacher-salaries/payments');

  await http('POST', '/attendance', {
    token: adminToken,
    body: {
      studentId: Number(student.id),
      groupId: Number(group.id),
      attendanceDate,
      status: 'PRESENT',
      note: 'Smoke single attendance',
      branchId: adminBranchId,
    },
  });
  console.log('OK: POST /attendance');

  await http('POST', '/attendance/bulk', {
    token: adminToken,
    body: {
      groupId: Number(group.id),
      attendanceDate,
      branchId: adminBranchId,
      attendances: [
        {
          studentId: Number(student.id),
          status: 'ABSENT',
          note: 'Smoke bulk attendance',
        },
      ],
    },
  });
  console.log('OK: POST /attendance/bulk');

  await http('POST', '/auth/logout', {
    token: adminToken,
    query: { userId: Number(adminLogin.userId) },
    expectedStatus: [200, 201],
  });
  console.log('OK: POST /auth/logout (admin)');

  await http('POST', '/auth/logout', {
    token: superToken,
    query: { userId: Number(superLogin.userId) },
    expectedStatus: [200, 201],
  });
  console.log('OK: POST /auth/logout (superadmin)');

  console.log('Smoke test finished: all POST endpoints passed.');
}

main().catch((error) => {
  console.error('Smoke test failed');
  console.error(error?.message || error);
  process.exit(1);
});
