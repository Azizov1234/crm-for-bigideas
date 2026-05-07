# Auto Sale Backend (NestJS)

Ushbu loyiha `for_avto_sale_backend` arxitekturasi asosida NestJS + Prisma formatida tuzilgan.

## Arxitektura

Loyiha 3 ta asosiy qatlamga bo‘lingan:

1. `src/core`  
   Infratuzilma (DB ulanish):
   - `src/core/prisma/prisma.service.ts`  
     Prisma client lifecycle (`$connect`, `$disconnect`)
   - `src/core/prisma/prisma.module.ts`  
     `PrismaService`ni global export qiladi

2. `src/common`  
   Umumiy va qayta ishlatiladigan qismlar:
   - `decorators/`
     - `current-user.decorator.ts`: request ichidan `user`ni olish
     - `role.ts`, `roles.decorator.ts`: role metadata (`@Roles(...)`)
   - `guards/`
     - `jwt-auth.guard.ts` (`AuthGuard`): Bearer tokenni tekshiradi
     - `role.guard.ts` (`RoleGuard`): role asosida ruxsat
     - `branch-access.service.ts`: filial (`branch`) bo‘yicha access tekshiruvi
   - `utils/`
     - `security.module.ts`: JWT, bcrypt, guard/service providerlari
     - `jwt.service.ts`: token sign/verify
     - `bcrypt.service.ts`: hash/compare
     - `date.util.ts`, `format.util.ts`: sana va format helperlar
   - `filters/`
     - `global-exception.filter.ts`: xatolarni bitta formatda qaytarish

3. `src/modules`  
   Har bir biznes domen uchun alohida modul:
   - `auth` (`auth.controller.ts`, `auth.service.ts`, `dto/*`)
   - `user`
   - `branch`
   - `teacher`
   - `student`
   - `group`
   - `enrollment`
   - `attendance`
   - `payment`
   - `expense`
   - `product-sale`
   - `teacher-salary`
   - `report`
   - `dashboard`

Har bir modul ichida pattern bir xil:
- `*.controller.ts`: endpointlar
- `*.service.ts`: biznes mantiq
- `dto/*`: request validatsiya sinflari
- `*.module.ts`: dependency wiring

## Guardlar (for_avto_sale_backend uslubi)

- `AuthGuard` (`common/guards/jwt-auth.guard.ts`)  
  Token bo‘lmasa yoki noto‘g‘ri bo‘lsa requestni to‘xtatadi.
- `RoleGuard` (`common/guards/role.guard.ts`)  
  `@Roles(...)` bilan birga ishlaydi.
- `BranchAccessService`  
  `SUPER_ADMIN` va `ADMIN` uchun branch-level ruxsatni tekshiradi.

## Validation va ID oqimi

ID va query paramlar to‘liq tekshiruvdan o‘tadi:

- `ParsePositiveIntPipe`  
  `id`, `branchId`, `teacherId`, `studentId`, `groupId` kabi qiymatlar `> 0` butun son bo‘lishini tekshiradi.
- `ParseIntRangePipe` / `ParseOptionalIntRangePipe`  
  `month` kabi intervalga bog‘liq qiymatlar (masalan `1..12`)ni tekshiradi.
- `ParseDatePipe`  
  `date`, `startDate`, `endDate` uchun valid ISO date tekshiruvi.
- `ensureYearMonthPair`  
  `year` va `month`dan faqat bittasi yuborilsa xato qaytaradi.
- `ensureValidDateRange`  
  `startDate > endDate` bo‘lsa xato qaytaradi.

Shu bilan `Number(...)` orqali tekshiruvsiz konvertatsiya ishlatilmaydi.

## Prisma Schema

Jami **12 ta model**:

1. `User`
2. `RefreshToken`
3. `Branch`
4. `Student`
5. `Teacher`
6. `Group`
7. `Enrollment`
8. `Attendance`
9. `Payment`
10. `Expense`
11. `ProductSale`
12. `TeacherSalaryPayment`

Asosiy enumlar:
- `Role`
- `AttendanceStatus`
- `PaymentCategory`
- `PaymentStatus`
- `ExpenseCategory`
- `ProductCategory`
- `SalaryType`

## Ishga tushirish

1. Paketlar:
```bash
npm install
```

2. Prisma client:
```bash
npm run prisma:generate
```

3. Build:
```bash
npm run build
```

4. Dev run:
```bash
npm run start:dev
```

5. Demo ma’lumot (seed):
```bash
npm run prisma:seed
```

`DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRATION`, `JWT_REFRESH_EXPIRATION` qiymatlarini `.env`da berish kerak.
