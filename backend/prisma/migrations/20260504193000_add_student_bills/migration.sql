-- Add StudentBillStatus enum
CREATE TYPE "StudentBillStatus" AS ENUM ('UNPAID', 'PARTIAL', 'PAID', 'OVERDUE', 'CANCELLED');

-- Add bill reference to payments
ALTER TABLE "payments"
ADD COLUMN "bill_id" BIGINT;

-- Create monthly student bills table
CREATE TABLE "student_bills" (
  "id" BIGSERIAL NOT NULL,
  "student_id" BIGINT NOT NULL,
  "group_id" BIGINT NOT NULL,
  "branch_id" BIGINT NOT NULL,
  "year" INTEGER NOT NULL,
  "month" INTEGER NOT NULL,
  "amount_due" DECIMAL(10, 2) NOT NULL,
  "amount_paid" DECIMAL(10, 2) NOT NULL DEFAULT 0,
  "due_date" DATE,
  "status" "StudentBillStatus" NOT NULL DEFAULT 'UNPAID',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "student_bills_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "student_bills_student_id_group_id_year_month_key"
ON "student_bills"("student_id", "group_id", "year", "month");

ALTER TABLE "student_bills"
ADD CONSTRAINT "student_bills_student_id_fkey"
FOREIGN KEY ("student_id") REFERENCES "students"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "student_bills"
ADD CONSTRAINT "student_bills_group_id_fkey"
FOREIGN KEY ("group_id") REFERENCES "groups"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "student_bills"
ADD CONSTRAINT "student_bills_branch_id_fkey"
FOREIGN KEY ("branch_id") REFERENCES "branches"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "payments"
ADD CONSTRAINT "payments_bill_id_fkey"
FOREIGN KEY ("bill_id") REFERENCES "student_bills"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
