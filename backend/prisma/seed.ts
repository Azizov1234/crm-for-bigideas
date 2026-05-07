import {
  AttendanceStatus,
  ExpenseCategory,
  PaymentCategory,
  PaymentStatus,
  Prisma,
  PrismaClient,
  ProductCategory,
  Role,
  StudentBillStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';

const envPaths = [
  resolve(process.cwd(), '.env'),
  resolve(process.cwd(), 'backend-nest/.env'),
  resolve(__dirname, '../.env'),
];

for (const envPath of envPaths) {
  loadEnv({ path: envPath, override: true });
}

const prisma = new PrismaClient();
const SEED_PREFIX = '[SEED_V2]';

type SeedTeacher = {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string;
};

type SeedGroup = {
  key: string;
  name: string;
  description: string;
  startTime: string;
  endTime: string;
  daysOfWeek: string;
  teacherSlot: number;
  tuitionFee: number;
  teacherSalaryAmount: number;
};

type SeedStudent = {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  parentPhoneNumber: string;
  paymentDayOfMonth: number;
};

type BranchSeed = {
  key: string;
  name: string;
  address: string;
  adminUsername: string;
  adminPassword: string;
  teachers: SeedTeacher[];
  groups: SeedGroup[];
  students: SeedStudent[];
};

type MonthRef = {
  year: number;
  month: number;
  offset: number;
};

type SeededTeacher = Awaited<ReturnType<typeof ensureTeacher>>;
type SeededStudent = Awaited<ReturnType<typeof ensureStudent>>;
type SeededGroup = Awaited<ReturnType<typeof ensureGroup>>;

const BRANCH_SEEDS: BranchSeed[] = [
  {
    key: 'main',
    name: 'Auto Sale Main Branch',
    address: 'Tashkent, Sergeli',
    adminUsername: 'admin_main',
    adminPassword: 'admin_main_123',
    teachers: [
      {
        firstName: 'Jasur',
        lastName: 'Umarov',
        phoneNumber: '+998901112200',
        email: 'jasur.umarov@example.com',
      },
      {
        firstName: 'Madina',
        lastName: 'Qosimova',
        phoneNumber: '+998901112201',
        email: 'madina.qosimova@example.com',
      },
    ],
    groups: [
      {
        key: 'beginner',
        name: 'Beginner A',
        description: 'Boshlangich haydovchilik nazariyasi',
        startTime: '09:00',
        endTime: '10:30',
        daysOfWeek: 'MONDAY,WEDNESDAY,FRIDAY',
        teacherSlot: 0,
        tuitionFee: 850000,
        teacherSalaryAmount: 260000,
      },
      {
        key: 'intermediate',
        name: 'Intermediate B',
        description: 'Orta daraja nazariya va test',
        startTime: '11:00',
        endTime: '12:30',
        daysOfWeek: 'TUESDAY,THURSDAY,SATURDAY',
        teacherSlot: 1,
        tuitionFee: 930000,
        teacherSalaryAmount: 300000,
      },
      {
        key: 'evening',
        name: 'Evening C',
        description: 'Kechki guruh ishlovchilar uchun',
        startTime: '18:00',
        endTime: '19:30',
        daysOfWeek: 'MONDAY,TUESDAY,THURSDAY',
        teacherSlot: 0,
        tuitionFee: 980000,
        teacherSalaryAmount: 320000,
      },
    ],
    students: [
      {
        firstName: 'Aziz',
        lastName: 'Karimov',
        phoneNumber: '+998901112211',
        parentPhoneNumber: '+998901112291',
        paymentDayOfMonth: 7,
      },
      {
        firstName: 'Sardor',
        lastName: 'Tursunov',
        phoneNumber: '+998901112212',
        parentPhoneNumber: '+998901112292',
        paymentDayOfMonth: 10,
      },
      {
        firstName: 'Nodira',
        lastName: 'Rahimova',
        phoneNumber: '+998901112213',
        parentPhoneNumber: '+998901112293',
        paymentDayOfMonth: 12,
      },
      {
        firstName: 'Shahzod',
        lastName: 'Eshonov',
        phoneNumber: '+998901112214',
        parentPhoneNumber: '+998901112294',
        paymentDayOfMonth: 15,
      },
      {
        firstName: 'Iroda',
        lastName: 'Sodiqova',
        phoneNumber: '+998901112215',
        parentPhoneNumber: '+998901112295',
        paymentDayOfMonth: 18,
      },
      {
        firstName: 'Behruz',
        lastName: 'Mamatov',
        phoneNumber: '+998901112216',
        parentPhoneNumber: '+998901112296',
        paymentDayOfMonth: 22,
      },
    ],
  },
  {
    key: 'yunusobod',
    name: 'Auto Sale Yunusobod Branch',
    address: 'Tashkent, Yunusobod',
    adminUsername: 'admin_yunusobod',
    adminPassword: 'admin_yunusobod_123',
    teachers: [
      {
        firstName: 'Dilshod',
        lastName: 'Rasulov',
        phoneNumber: '+998901112233',
        email: 'dilshod.rasulov@example.com',
      },
      {
        firstName: 'Marjona',
        lastName: 'Iskandarova',
        phoneNumber: '+998901112234',
        email: 'marjona.iskandarova@example.com',
      },
    ],
    groups: [
      {
        key: 'morning',
        name: 'Morning A',
        description: 'Ertalabgi intensiv guruh',
        startTime: '08:30',
        endTime: '10:00',
        daysOfWeek: 'MONDAY,WEDNESDAY,FRIDAY',
        teacherSlot: 0,
        tuitionFee: 900000,
        teacherSalaryAmount: 280000,
      },
      {
        key: 'day',
        name: 'Day B',
        description: 'Kunduzgi mashgulotlar',
        startTime: '13:00',
        endTime: '14:30',
        daysOfWeek: 'TUESDAY,THURSDAY,SATURDAY',
        teacherSlot: 1,
        tuitionFee: 940000,
        teacherSalaryAmount: 300000,
      },
      {
        key: 'weekend',
        name: 'Weekend C',
        description: 'Faqat hafta oxiri guruh',
        startTime: '15:00',
        endTime: '17:00',
        daysOfWeek: 'SATURDAY,SUNDAY',
        teacherSlot: 1,
        tuitionFee: 990000,
        teacherSalaryAmount: 340000,
      },
    ],
    students: [
      {
        firstName: 'Madina',
        lastName: 'Aliyeva',
        phoneNumber: '+998901112244',
        parentPhoneNumber: '+998901112281',
        paymentDayOfMonth: 6,
      },
      {
        firstName: 'Shohruh',
        lastName: 'Islomov',
        phoneNumber: '+998901112245',
        parentPhoneNumber: '+998901112282',
        paymentDayOfMonth: 9,
      },
      {
        firstName: 'Umida',
        lastName: 'Safarova',
        phoneNumber: '+998901112246',
        parentPhoneNumber: '+998901112283',
        paymentDayOfMonth: 11,
      },
      {
        firstName: 'Javohir',
        lastName: 'Qodirov',
        phoneNumber: '+998901112247',
        parentPhoneNumber: '+998901112284',
        paymentDayOfMonth: 14,
      },
      {
        firstName: 'Zarina',
        lastName: 'Abduqodirova',
        phoneNumber: '+998901112248',
        parentPhoneNumber: '+998901112285',
        paymentDayOfMonth: 17,
      },
      {
        firstName: 'Asilbek',
        lastName: 'Nazarov',
        phoneNumber: '+998901112249',
        parentPhoneNumber: '+998901112286',
        paymentDayOfMonth: 20,
      },
    ],
  },
  {
    key: 'chilonzor',
    name: 'Auto Sale Chilonzor Branch',
    address: 'Tashkent, Chilonzor',
    adminUsername: 'admin_chilonzor',
    adminPassword: 'admin_chilonzor_123',
    teachers: [
      {
        firstName: 'Komil',
        lastName: 'Yuldashev',
        phoneNumber: '+998901112266',
        email: 'komil.yuldashev@example.com',
      },
      {
        firstName: 'Nilufar',
        lastName: 'Ravshanova',
        phoneNumber: '+998901112267',
        email: 'nilufar.ravshanova@example.com',
      },
    ],
    groups: [
      {
        key: 'basic',
        name: 'Basic A',
        description: 'Asosiy tayyorlov guruhi',
        startTime: '10:00',
        endTime: '11:30',
        daysOfWeek: 'MONDAY,WEDNESDAY,FRIDAY',
        teacherSlot: 0,
        tuitionFee: 880000,
        teacherSalaryAmount: 270000,
      },
      {
        key: 'advanced',
        name: 'Advanced B',
        description: 'Kuchaytirilgan test guruhi',
        startTime: '12:00',
        endTime: '13:30',
        daysOfWeek: 'TUESDAY,THURSDAY,SATURDAY',
        teacherSlot: 1,
        tuitionFee: 960000,
        teacherSalaryAmount: 320000,
      },
      {
        key: 'night',
        name: 'Night C',
        description: 'Kechki nazariya mashgulotlari',
        startTime: '19:00',
        endTime: '20:30',
        daysOfWeek: 'MONDAY,TUESDAY,THURSDAY',
        teacherSlot: 0,
        tuitionFee: 990000,
        teacherSalaryAmount: 340000,
      },
    ],
    students: [
      {
        firstName: 'Bekzod',
        lastName: 'Normatov',
        phoneNumber: '+998901112271',
        parentPhoneNumber: '+998901112301',
        paymentDayOfMonth: 8,
      },
      {
        firstName: 'Sarvinoz',
        lastName: 'Abdullayeva',
        phoneNumber: '+998901112272',
        parentPhoneNumber: '+998901112302',
        paymentDayOfMonth: 10,
      },
      {
        firstName: 'Davron',
        lastName: 'Salimov',
        phoneNumber: '+998901112273',
        parentPhoneNumber: '+998901112303',
        paymentDayOfMonth: 13,
      },
      {
        firstName: 'Mubina',
        lastName: 'Jalolova',
        phoneNumber: '+998901112274',
        parentPhoneNumber: '+998901112304',
        paymentDayOfMonth: 16,
      },
      {
        firstName: 'Farrux',
        lastName: 'Bozorov',
        phoneNumber: '+998901112275',
        parentPhoneNumber: '+998901112305',
        paymentDayOfMonth: 19,
      },
      {
        firstName: 'Shaxnoza',
        lastName: 'Raxmatova',
        phoneNumber: '+998901112276',
        parentPhoneNumber: '+998901112306',
        paymentDayOfMonth: 23,
      },
    ],
  },
];

function asDateUTC(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

function getLastDayOfMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function safeDate(year: number, month: number, day: number) {
  const normalizedDay = Math.min(Math.max(day, 1), getLastDayOfMonth(year, month));
  return asDateUTC(year, month, normalizedDay);
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function toNumber(value: Prisma.Decimal | number | null | undefined) {
  if (value === null || value === undefined) {
    return 0;
  }
  if (typeof value === 'number') {
    return value;
  }
  return Number(value.toString());
}

function getMonthRefs(): MonthRef[] {
  const offsets = [-2, -1, 0];
  return offsets.map((offset) => {
    const date = new Date();
    const normalized = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
    normalized.setUTCMonth(normalized.getUTCMonth() + offset);
    return {
      year: normalized.getUTCFullYear(),
      month: normalized.getUTCMonth() + 1,
      offset,
    };
  });
}

function parsePositiveLimit(rawValue: string | undefined, fallback: number) {
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function distributeCount(total: number, buckets: number) {
  const safeBuckets = Math.max(1, buckets);
  const result = Array.from({ length: safeBuckets }, () => 0);
  for (let index = 0; index < Math.max(0, total); index += 1) {
    result[index % safeBuckets] += 1;
  }
  return result;
}

function getLimitedBranchSeeds() {
  const maxBranches = parsePositiveLimit(process.env.MOCK_MAX_BRANCHES, 2);
  const maxTeachers = parsePositiveLimit(process.env.MOCK_MAX_TEACHERS, 2);
  const maxGroups = parsePositiveLimit(process.env.MOCK_MAX_GROUPS, 3);
  const maxStudents = parsePositiveLimit(process.env.MOCK_MAX_STUDENTS, 5);

  const selectedBranches = BRANCH_SEEDS.slice(0, maxBranches);
  const branchCount = Math.max(1, selectedBranches.length);

  // Limits are interpreted as TOTAL counts across selected branches.
  const teacherPlan = distributeCount(Math.max(maxTeachers, branchCount), branchCount);
  const groupPlan = distributeCount(Math.max(maxGroups, branchCount), branchCount);
  const studentPlan = distributeCount(Math.max(maxStudents, branchCount), branchCount);

  return selectedBranches.map((seed, index) => {
    const teachers = seed.teachers.slice(0, teacherPlan[index]);
    const teacherCount = Math.max(1, teachers.length);
    const groups = seed.groups.slice(0, groupPlan[index]).map((groupSeed) => ({
      ...groupSeed,
      teacherSlot: teacherCount > 0 ? groupSeed.teacherSlot % teacherCount : 0,
    }));

    return {
      ...seed,
      teachers,
      groups,
      students: seed.students.slice(0, studentPlan[index]),
    };
  });
}

function buildKey(params: {
  branchName: string;
  firstName: string;
  lastName: string;
}) {
  return `${params.branchName}::${params.firstName}::${params.lastName}`;
}

async function markInactiveSeedRecords(selectedSeeds: BranchSeed[]) {
  const allAdminUsernames = BRANCH_SEEDS.map((branch) => branch.adminUsername);
  const selectedAdminUsernames = new Set(selectedSeeds.map((branch) => branch.adminUsername));

  await prisma.user.updateMany({
    where: {
      username: { in: allAdminUsernames.filter((username) => !selectedAdminUsernames.has(username)) },
    },
    data: { deleted: true },
  });

  const allBranchNames = BRANCH_SEEDS.map((branch) => branch.name);
  const branches = await prisma.branch.findMany({
    where: { name: { in: allBranchNames } },
    select: { id: true, name: true },
  });
  const branchIdByName = new Map(branches.map((branch) => [branch.name, branch.id]));

  const allTeacherKeys = new Set(
    BRANCH_SEEDS.flatMap((branch) =>
      branch.teachers.map((teacher) =>
        buildKey({
          branchName: branch.name,
          firstName: teacher.firstName,
          lastName: teacher.lastName,
        }),
      ),
    ),
  );
  const selectedTeacherKeys = new Set(
    selectedSeeds.flatMap((branch) =>
      branch.teachers.map((teacher) =>
        buildKey({
          branchName: branch.name,
          firstName: teacher.firstName,
          lastName: teacher.lastName,
        }),
      ),
    ),
  );

  const allStudentKeys = new Set(
    BRANCH_SEEDS.flatMap((branch) =>
      branch.students.map((student) =>
        buildKey({
          branchName: branch.name,
          firstName: student.firstName,
          lastName: student.lastName,
        }),
      ),
    ),
  );
  const selectedStudentKeys = new Set(
    selectedSeeds.flatMap((branch) =>
      branch.students.map((student) =>
        buildKey({
          branchName: branch.name,
          firstName: student.firstName,
          lastName: student.lastName,
        }),
      ),
    ),
  );

  const allGroupsByBranch = new Map<string, Set<string>>();
  for (const branch of BRANCH_SEEDS) {
    allGroupsByBranch.set(branch.name, new Set(branch.groups.map((group) => `${branch.name} - ${group.name}`)));
  }

  const selectedGroupsByBranch = new Map<string, Set<string>>();
  for (const branch of selectedSeeds) {
    selectedGroupsByBranch.set(
      branch.name,
      new Set(branch.groups.map((group) => `${branch.name} - ${group.name}`)),
    );
  }

  for (const [branchName, branchId] of branchIdByName.entries()) {
    const allGroupNames = allGroupsByBranch.get(branchName) ?? new Set<string>();
    const selectedGroupNames = selectedGroupsByBranch.get(branchName) ?? new Set<string>();
    const groupsToDisable = [...allGroupNames].filter((groupName) => !selectedGroupNames.has(groupName));

    if (groupsToDisable.length > 0) {
      await prisma.group.updateMany({
        where: {
          branchId,
          name: { in: groupsToDisable },
        },
        data: { deleted: true },
      });
    }

    const teachers = await prisma.teacher.findMany({
      where: { branchId },
      select: { id: true, firstName: true, lastName: true },
    });
    const teacherIdsToDisable = teachers
      .filter((teacher) =>
        allTeacherKeys.has(
          buildKey({
            branchName,
            firstName: teacher.firstName,
            lastName: teacher.lastName,
          }),
        ),
      )
      .filter(
        (teacher) =>
          !selectedTeacherKeys.has(
            buildKey({
              branchName,
              firstName: teacher.firstName,
              lastName: teacher.lastName,
            }),
          ),
      )
      .map((teacher) => teacher.id);

    if (teacherIdsToDisable.length > 0) {
      await prisma.teacher.updateMany({
        where: { id: { in: teacherIdsToDisable } },
        data: { deleted: true },
      });
    }

    const students = await prisma.student.findMany({
      where: { branchId },
      select: { id: true, firstName: true, lastName: true },
    });
    const studentIdsToDisable = students
      .filter((student) =>
        allStudentKeys.has(
          buildKey({
            branchName,
            firstName: student.firstName,
            lastName: student.lastName,
          }),
        ),
      )
      .filter(
        (student) =>
          !selectedStudentKeys.has(
            buildKey({
              branchName,
              firstName: student.firstName,
              lastName: student.lastName,
            }),
          ),
      )
      .map((student) => student.id);

    if (studentIdsToDisable.length > 0) {
      await prisma.student.updateMany({
        where: { id: { in: studentIdsToDisable } },
        data: { deleted: true },
      });
    }
  }
}

function isPastDate(date: Date) {
  const target = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return target < today;
}

function resolveBillStatus(amountDue: number, amountPaid: number, dueDate: Date | null) {
  if (amountDue <= 0 || amountPaid >= amountDue) {
    return StudentBillStatus.PAID;
  }

  if (dueDate && isPastDate(dueDate) && amountPaid < amountDue) {
    return StudentBillStatus.OVERDUE;
  }

  if (amountPaid > 0 && amountPaid < amountDue) {
    return StudentBillStatus.PARTIAL;
  }

  return StudentBillStatus.UNPAID;
}

function plannedPaidAmount(planIndex: number, monthOffset: number, amountDue: number) {
  const mode = planIndex % 4;

  if (monthOffset === -2) {
    if (mode === 0) return 0;
    if (mode === 1) return roundMoney(amountDue * 0.5);
    if (mode === 2) return amountDue;
    return roundMoney(amountDue * 0.25);
  }

  if (monthOffset === -1) {
    if (mode === 0) return roundMoney(amountDue * 0.3);
    if (mode === 1) return amountDue;
    if (mode === 2) return 0;
    return roundMoney(amountDue * 0.8);
  }

  if (mode === 0) return amountDue;
  if (mode === 1) return roundMoney(amountDue * 0.4);
  if (mode === 2) return 0;
  return roundMoney(amountDue * 0.6);
}

async function ensureBranch(seed: BranchSeed) {
  const existing = await prisma.branch.findFirst({
    where: { name: seed.name },
  });

  if (!existing) {
    return prisma.branch.create({
      data: {
        name: seed.name,
        address: seed.address,
      },
    });
  }

  return prisma.branch.update({
    where: { id: existing.id },
    data: {
      address: seed.address,
    },
  });
}

async function ensureUser(params: {
  username: string;
  password: string;
  role: Role;
  branchId?: bigint | null;
}) {
  const { username, password, role, branchId = null } = params;
  const hashedPassword = await bcrypt.hash(password, 10);

  const existing = await prisma.user.findUnique({
    where: { username },
  });

  if (!existing) {
    return prisma.user.create({
      data: {
        username,
        password: hashedPassword,
        role,
        branchId: role === Role.SUPER_ADMIN ? null : branchId,
        deleted: false,
      },
    });
  }

  return prisma.user.update({
    where: { id: existing.id },
    data: {
      password: hashedPassword,
      role,
      branchId: role === Role.SUPER_ADMIN ? null : branchId,
      deleted: false,
    },
  });
}

async function ensureTeacher(branchId: bigint, seed: SeedTeacher) {
  const existing = await prisma.teacher.findFirst({
    where: {
      branchId,
      firstName: seed.firstName,
      lastName: seed.lastName,
    },
  });

  if (!existing) {
    return prisma.teacher.create({
      data: {
        branchId,
        firstName: seed.firstName,
        lastName: seed.lastName,
        phoneNumber: seed.phoneNumber,
        email: seed.email,
      },
    });
  }

  return prisma.teacher.update({
    where: { id: existing.id },
    data: {
      phoneNumber: seed.phoneNumber,
      email: seed.email,
      deleted: false,
    },
  });
}

async function ensureStudent(branchId: bigint, seed: SeedStudent) {
  const existing = await prisma.student.findFirst({
    where: {
      branchId,
      firstName: seed.firstName,
      lastName: seed.lastName,
    },
  });

  if (!existing) {
    return prisma.student.create({
      data: {
        branchId,
        firstName: seed.firstName,
        lastName: seed.lastName,
        phoneNumber: seed.phoneNumber,
        parentPhoneNumber: seed.parentPhoneNumber,
        paymentDayOfMonth: seed.paymentDayOfMonth,
        deleted: false,
      },
    });
  }

  return prisma.student.update({
    where: { id: existing.id },
    data: {
      phoneNumber: seed.phoneNumber,
      parentPhoneNumber: seed.parentPhoneNumber,
      paymentDayOfMonth: seed.paymentDayOfMonth,
      deleted: false,
    },
  });
}

async function ensureGroup(params: {
  branchId: bigint;
  teacherId: bigint;
  branchName: string;
  seed: SeedGroup;
}) {
  const { branchId, teacherId, branchName, seed } = params;
  const groupName = `${branchName} - ${seed.name}`;

  const existing = await prisma.group.findFirst({
    where: {
      branchId,
      name: groupName,
    },
  });

  if (!existing) {
    return prisma.group.create({
      data: {
        branchId,
        teacherId,
        name: groupName,
        description: `${SEED_PREFIX} ${seed.description}`,
        startTime: seed.startTime,
        endTime: seed.endTime,
        daysOfWeek: seed.daysOfWeek,
        deleted: false,
      },
    });
  }

  return prisma.group.update({
    where: { id: existing.id },
    data: {
      teacherId,
      description: `${SEED_PREFIX} ${seed.description}`,
      startTime: seed.startTime,
      endTime: seed.endTime,
      daysOfWeek: seed.daysOfWeek,
      deleted: false,
    },
  });
}

async function ensureEnrollment(params: {
  studentId: bigint;
  groupId: bigint;
  tuitionFee: number;
  teacherSalaryAmount: number;
  enrolledAt: Date;
}) {
  const { studentId, groupId, tuitionFee, teacherSalaryAmount, enrolledAt } = params;

  return prisma.enrollment.upsert({
    where: {
      studentId_groupId: {
        studentId,
        groupId,
      },
    },
    create: {
      studentId,
      groupId,
      tuitionFee,
      teacherSalaryAmount,
      enrolledAt,
    },
    update: {
      tuitionFee,
      teacherSalaryAmount,
      enrolledAt,
    },
  });
}

async function ensureExpense(params: {
  branchId: bigint;
  marker: string;
  amount: number;
  category: ExpenseCategory;
  createdAt: Date;
}) {
  const { branchId, marker, amount, category, createdAt } = params;
  const existing = await prisma.expense.findFirst({
    where: {
      branchId,
      description: marker,
    },
  });

  if (!existing) {
    return prisma.expense.create({
      data: {
        branchId,
        description: marker,
        amount,
        category,
        createdAt,
      },
    });
  }

  return prisma.expense.update({
    where: { id: existing.id },
    data: {
      amount,
      category,
    },
  });
}

async function ensureTeacherSalary(params: {
  branchId: bigint;
  teacherId: bigint;
  marker: string;
  year: number;
  month: number;
  amount: number;
  createdAt: Date;
}) {
  const { branchId, teacherId, marker, year, month, amount, createdAt } = params;
  const existing = await prisma.teacherSalaryPayment.findFirst({
    where: {
      branchId,
      teacherId,
      year,
      month,
      description: marker,
    },
  });

  if (!existing) {
    return prisma.teacherSalaryPayment.create({
      data: {
        branchId,
        teacherId,
        year,
        month,
        amount,
        description: marker,
        createdAt,
      },
    });
  }

  return prisma.teacherSalaryPayment.update({
    where: { id: existing.id },
    data: {
      amount,
      createdAt,
    },
  });
}

async function ensureProductSale(params: {
  branchId: bigint;
  studentId: bigint;
  marker: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  category: ProductCategory;
  createdAt: Date;
}) {
  const { branchId, studentId, marker, productName, quantity, unitPrice, category, createdAt } = params;
  const existing = await prisma.productSale.findFirst({
    where: {
      branchId,
      studentId,
      description: marker,
    },
  });

  const totalAmount = roundMoney(quantity * unitPrice);

  if (!existing) {
    return prisma.productSale.create({
      data: {
        branchId,
        studentId,
        description: marker,
        productName,
        quantity,
        unitPrice,
        totalAmount,
        category,
        createdAt,
      },
    });
  }

  return prisma.productSale.update({
    where: { id: existing.id },
    data: {
      productName,
      quantity,
      unitPrice,
      totalAmount,
      category,
      createdAt,
    },
  });
}

async function ensurePayment(params: {
  marker: string;
  studentId: bigint;
  groupId: bigint;
  branchId: bigint;
  billId?: bigint | null;
  amount: number;
  category: PaymentCategory;
  status: PaymentStatus;
  paymentDate: Date;
  paymentDueDate: Date | null;
  createdAt: Date;
}) {
  const {
    marker,
    studentId,
    groupId,
    branchId,
    billId = null,
    amount,
    category,
    status,
    paymentDate,
    paymentDueDate,
    createdAt,
  } = params;

  const existing = await prisma.payment.findFirst({
    where: {
      branchId,
      description: marker,
    },
  });

  if (!existing) {
    return prisma.payment.create({
      data: {
        studentId,
        groupId,
        branchId,
        billId,
        amount,
        description: marker,
        category,
        status,
        paymentDate,
        paymentDueDate,
        createdAt,
      },
    });
  }

  return prisma.payment.update({
    where: { id: existing.id },
    data: {
      studentId,
      groupId,
      branchId,
      billId,
      amount,
      category,
      status,
      paymentDate,
      paymentDueDate,
      createdAt,
    },
  });
}

async function syncStudentBillState(billId: bigint) {
  const bill = await prisma.studentBill.findUnique({
    where: { id: billId },
  });

  if (!bill || bill.status === StudentBillStatus.CANCELLED) {
    return;
  }

  const aggregate = await prisma.payment.aggregate({
    where: {
      billId,
      status: PaymentStatus.COMPLETED,
    },
    _sum: { amount: true },
  });

  const amountDue = toNumber(bill.amountDue);
  const amountPaid = toNumber(aggregate._sum.amount ?? 0);
  const status = resolveBillStatus(amountDue, amountPaid, bill.dueDate);

  await prisma.studentBill.update({
    where: { id: billId },
    data: {
      amountPaid: new Prisma.Decimal(amountPaid),
      status,
    },
  });
}

async function seedBranchDataset(branchSeed: BranchSeed, monthRefs: MonthRef[]) {
  const branch = await ensureBranch(branchSeed);
  await ensureUser({
    username: branchSeed.adminUsername,
    password: branchSeed.adminPassword,
    role: Role.ADMIN,
    branchId: branch.id,
  });

  const teachers: SeededTeacher[] = [];
  for (const teacherSeed of branchSeed.teachers) {
    const teacher = await ensureTeacher(branch.id, teacherSeed);
    teachers.push(teacher);
  }

  const groups: Array<SeededGroup & { plan: SeedGroup }> = [];
  for (const groupSeed of branchSeed.groups) {
    const teacher = teachers[groupSeed.teacherSlot];
    if (!teacher) {
      throw new Error(`Invalid teacher slot for group ${groupSeed.name}`);
    }
    const group = await ensureGroup({
      branchId: branch.id,
      teacherId: teacher.id,
      branchName: branchSeed.name,
      seed: groupSeed,
    });
    groups.push({
      ...group,
      plan: groupSeed,
    });
  }

  const students: SeededStudent[] = [];
  for (const studentSeed of branchSeed.students) {
    const student = await ensureStudent(branch.id, studentSeed);
    students.push(student);
  }

  const enrollmentBaseDate = monthRefs[0]
    ? asDateUTC(monthRefs[0].year, monthRefs[0].month, 1)
    : new Date();

  const enrollmentsToSeed: Array<{
    studentId: bigint;
    groupId: bigint;
    tuitionFee: number;
    teacherSalaryAmount: number;
    order: number;
  }> = [];

  for (let index = 0; index < students.length; index += 1) {
    const student = students[index];
    const primaryGroup = groups[index % groups.length];
    const extraFee = index * 15000;

    enrollmentsToSeed.push({
      studentId: student.id,
      groupId: primaryGroup.id,
      tuitionFee: primaryGroup.plan.tuitionFee + extraFee,
      teacherSalaryAmount: primaryGroup.plan.teacherSalaryAmount + Math.round(extraFee * 0.3),
      order: index,
    });

    if (index % 3 === 0) {
      const secondGroup = groups[(index + 1) % groups.length];
      if (secondGroup.id !== primaryGroup.id) {
        enrollmentsToSeed.push({
          studentId: student.id,
          groupId: secondGroup.id,
          tuitionFee: secondGroup.plan.tuitionFee + extraFee,
          teacherSalaryAmount: secondGroup.plan.teacherSalaryAmount + Math.round(extraFee * 0.3),
          order: index + 20,
        });
      }
    }
  }

  for (const plan of enrollmentsToSeed) {
    await ensureEnrollment({
      studentId: plan.studentId,
      groupId: plan.groupId,
      tuitionFee: plan.tuitionFee,
      teacherSalaryAmount: plan.teacherSalaryAmount,
      enrolledAt: enrollmentBaseDate,
    });
  }

  for (const monthRef of monthRefs) {
    const monthDate = asDateUTC(monthRef.year, monthRef.month, 5);

    await ensureExpense({
      branchId: branch.id,
      marker: `${SEED_PREFIX}|EXPENSE|${branchSeed.key}|RENT|${monthRef.year}-${monthRef.month}`,
      amount: 2800000 + monthRef.month * 15000,
      category: ExpenseCategory.RENT,
      createdAt: monthDate,
    });
    await ensureExpense({
      branchId: branch.id,
      marker: `${SEED_PREFIX}|EXPENSE|${branchSeed.key}|UTIL|${monthRef.year}-${monthRef.month}`,
      amount: 780000 + monthRef.month * 7000,
      category: ExpenseCategory.UTILITIES,
      createdAt: monthDate,
    });
    await ensureExpense({
      branchId: branch.id,
      marker: `${SEED_PREFIX}|EXPENSE|${branchSeed.key}|SUP|${monthRef.year}-${monthRef.month}`,
      amount: 420000 + monthRef.month * 3500,
      category: ExpenseCategory.SUPPLIES,
      createdAt: monthDate,
    });

    for (const [teacherIndex, teacher] of teachers.entries()) {
      await ensureTeacherSalary({
        branchId: branch.id,
        teacherId: teacher.id,
        marker: `${SEED_PREFIX}|SALARY|${branchSeed.key}|T${teacherIndex}|${monthRef.year}-${monthRef.month}`,
        year: monthRef.year,
        month: monthRef.month,
        amount: 1200000 + teacherIndex * 250000 + monthRef.month * 8000,
        createdAt: monthDate,
      });
    }
  }

  for (const [studentIndex, student] of students.entries()) {
    const salesMonth = monthRefs[monthRefs.length - 1];
    const saleDate = asDateUTC(salesMonth.year, salesMonth.month, 18);
    const markerBase = `${SEED_PREFIX}|SALE|${branchSeed.key}|S${studentIndex}`;

    await ensureProductSale({
      branchId: branch.id,
      studentId: student.id,
      marker: `${markerBase}|BOOK|${salesMonth.year}-${salesMonth.month}`,
      productName: 'Nazariya kitobi',
      quantity: 1,
      unitPrice: 90000 + studentIndex * 5000,
      category: ProductCategory.BOOK,
      createdAt: saleDate,
    });
    await ensureProductSale({
      branchId: branch.id,
      studentId: student.id,
      marker: `${markerBase}|PEN|${salesMonth.year}-${salesMonth.month}`,
      productName: 'Qalam to`plami',
      quantity: 2,
      unitPrice: 15000,
      category: ProductCategory.PEN,
      createdAt: saleDate,
    });
  }

  const seededEnrollments = await prisma.enrollment.findMany({
    where: {
      student: { branchId: branch.id, deleted: false },
      group: { branchId: branch.id, deleted: false },
    },
    include: {
      student: true,
      group: true,
    },
    orderBy: [
      { studentId: 'asc' },
      { groupId: 'asc' },
    ],
  });

  for (const [enrollmentIndex, enrollment] of seededEnrollments.entries()) {
    for (const monthRef of monthRefs) {
      const paymentDay = enrollment.student.paymentDayOfMonth ?? 5;
      const dueDate = safeDate(monthRef.year, monthRef.month, paymentDay);
      const amountDue = toNumber(enrollment.tuitionFee);
      const plannedPaid = plannedPaidAmount(enrollmentIndex, monthRef.offset, amountDue);

      const initialStatus = resolveBillStatus(amountDue, plannedPaid, dueDate);

      const bill = await prisma.studentBill.upsert({
        where: {
          studentId_groupId_year_month: {
            studentId: enrollment.studentId,
            groupId: enrollment.groupId,
            year: monthRef.year,
            month: monthRef.month,
          },
        },
        create: {
          studentId: enrollment.studentId,
          groupId: enrollment.groupId,
          branchId: branch.id,
          year: monthRef.year,
          month: monthRef.month,
          amountDue,
          amountPaid: 0,
          dueDate,
          status: initialStatus,
          createdAt: asDateUTC(monthRef.year, monthRef.month, 1),
        },
        update: {
          branchId: branch.id,
          amountDue,
          dueDate,
        },
      });

      const billMarkerBase = `${SEED_PREFIX}|PAY|${branchSeed.key}|B${bill.id.toString()}|${monthRef.year}-${monthRef.month}`;

      if (plannedPaid > 0) {
        const firstChunk = roundMoney(plannedPaid * 0.6);
        const secondChunk = roundMoney(plannedPaid - firstChunk);
        const firstPaymentDate = safeDate(monthRef.year, monthRef.month, Math.max(1, paymentDay - 2));
        const secondPaymentDate = safeDate(monthRef.year, monthRef.month, Math.min(paymentDay + 2, 28));

        await ensurePayment({
          marker: `${billMarkerBase}|COMPLETED|1`,
          studentId: enrollment.studentId,
          groupId: enrollment.groupId,
          branchId: branch.id,
          billId: bill.id,
          amount: firstChunk,
          category: enrollmentIndex % 2 === 0 ? PaymentCategory.CASH : PaymentCategory.CARD,
          status: PaymentStatus.COMPLETED,
          paymentDate: firstPaymentDate,
          paymentDueDate: dueDate,
          createdAt: firstPaymentDate,
        });

        if (secondChunk > 0) {
          await ensurePayment({
            marker: `${billMarkerBase}|COMPLETED|2`,
            studentId: enrollment.studentId,
            groupId: enrollment.groupId,
            branchId: branch.id,
            billId: bill.id,
            amount: secondChunk,
            category: enrollmentIndex % 2 === 0 ? PaymentCategory.CARD : PaymentCategory.CASH,
            status: PaymentStatus.COMPLETED,
            paymentDate: secondPaymentDate,
            paymentDueDate: dueDate,
            createdAt: secondPaymentDate,
          });
        }
      }

      if ((enrollmentIndex + monthRef.month) % 5 === 0) {
        const pendingDate = safeDate(monthRef.year, monthRef.month, Math.min(paymentDay + 3, 28));
        await ensurePayment({
          marker: `${billMarkerBase}|PENDING`,
          studentId: enrollment.studentId,
          groupId: enrollment.groupId,
          branchId: branch.id,
          billId: bill.id,
          amount: roundMoney(amountDue * 0.2),
          category: PaymentCategory.CARD,
          status: PaymentStatus.PENDING,
          paymentDate: pendingDate,
          paymentDueDate: dueDate,
          createdAt: pendingDate,
        });
      }

      await syncStudentBillState(bill.id);
    }

    const latestMonth = monthRefs[monthRefs.length - 1];
    const attendanceDate = safeDate(latestMonth.year, latestMonth.month, 20);
    await prisma.attendance.upsert({
      where: {
        studentId_groupId_attendanceDate: {
          studentId: enrollment.studentId,
          groupId: enrollment.groupId,
          attendanceDate,
        },
      },
      create: {
        studentId: enrollment.studentId,
        groupId: enrollment.groupId,
        branchId: branch.id,
        attendanceDate,
        status: enrollmentIndex % 4 === 0 ? AttendanceStatus.ABSENT : AttendanceStatus.PRESENT,
        note: `${SEED_PREFIX} Attendance`,
        createdAt: attendanceDate,
      },
      update: {
        status: enrollmentIndex % 4 === 0 ? AttendanceStatus.ABSENT : AttendanceStatus.PRESENT,
        note: `${SEED_PREFIX} Attendance`,
      },
    });
  }
}

async function main() {
  const mockEnabled = (process.env.MOCK_DATA_SEED_ENABLED ?? 'true').toLowerCase();
  if (!(mockEnabled === 'true' || mockEnabled === '1')) {
    console.log('Mock seed skipped: MOCK_DATA_SEED_ENABLED is disabled');
    return;
  }

  const superAdminUsername = (process.env.SUPER_ADMIN_USERNAME ?? 'superadmin').trim();
  const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD ?? 'superadmin123';

  await ensureUser({
    username: superAdminUsername,
    password: superAdminPassword,
    role: Role.SUPER_ADMIN,
    branchId: null,
  });

  await ensureUser({
    username: 'superadmin_backup',
    password: 'superadmin_backup_123',
    role: Role.SUPER_ADMIN,
    branchId: null,
  });

  const allMonthRefs = getMonthRefs();
  const maxMonths = parsePositiveLimit(process.env.MOCK_MAX_MONTHS, 2);
  const monthRefs = allMonthRefs.slice(-Math.min(maxMonths, allMonthRefs.length));
  const branchSeeds = getLimitedBranchSeeds();
  await markInactiveSeedRecords(branchSeeds);

  for (const branchSeed of branchSeeds) {
    await seedBranchDataset(branchSeed, monthRefs);
  }

  console.log('Seed completed successfully.');
  console.log('Super admin credentials:');
  console.log(`- ${superAdminUsername} / ${superAdminPassword}`);
  console.log('- superadmin_backup / superadmin_backup_123');
  console.log('Admin credentials:');
  for (const branchSeed of branchSeeds) {
    console.log(`- ${branchSeed.adminUsername} / ${branchSeed.adminPassword}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
