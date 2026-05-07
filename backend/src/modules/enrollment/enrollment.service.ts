import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toId, toNumber } from '../../common/utils/format.util';
import { EnrollmentDtoReq } from './dto/enrollment.dto';

@Injectable()
export class EnrollmentService {
  constructor(private readonly prisma: PrismaService) {}

  async getStudentBranchId(studentId: number): Promise<number> {
    const student = await this.prisma.student.findUnique({ where: { id: BigInt(studentId) } });
    if (!student || student.deleted) {
      throw new NotFoundException(`Student not found: ${studentId}`);
    }
    return Number(student.branchId);
  }

  async getGroupBranchId(groupId: number): Promise<number> {
    const group = await this.prisma.group.findUnique({ where: { id: BigInt(groupId) } });
    if (!group || group.deleted) {
      throw new NotFoundException(`Group not found: ${groupId}`);
    }
    return Number(group.branchId);
  }

  async getEnrollmentBranchId(enrollmentId: number): Promise<number> {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: BigInt(enrollmentId) },
      include: { student: true },
    });
    if (!enrollment || enrollment.student.deleted) {
      throw new NotFoundException(`Enrollment not found: ${enrollmentId}`);
    }
    return Number(enrollment.student.branchId);
  }

  async createEnrollment(dto: EnrollmentDtoReq) {
    const student = await this.prisma.student.findUnique({ where: { id: BigInt(dto.studentId) }, include: { branch: true } });
    if (!student || student.deleted) {
      throw new NotFoundException(`Student not found: ${dto.studentId}`);
    }

    const group = await this.prisma.group.findUnique({ where: { id: BigInt(dto.groupId) } });
    if (!group || group.deleted) {
      throw new NotFoundException(`Group not found: ${dto.groupId}`);
    }

    if (student.branchId !== group.branchId) {
      throw new BadRequestException("O'quvchi va guruh bir filialda bo'lishi kerak!");
    }

    const exists = await this.prisma.enrollment.findUnique({
      where: {
        studentId_groupId: {
          studentId: student.id,
          groupId: group.id,
        },
      },
    });

    if (exists) {
      throw new BadRequestException("O'quvchi bu guruhda allaqachon ro'yxatda!");
    }

    const enrollment = await this.prisma.enrollment.create({
      data: {
        studentId: student.id,
        groupId: group.id,
        tuitionFee: dto.tuitionFee,
        teacherSalaryAmount: dto.teacherSalaryAmount ?? null,
      },
      include: { student: true, group: true },
    });

    return this.toDto(enrollment);
  }

  async updateEnrollment(id: number, dto: EnrollmentDtoReq) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: BigInt(id) },
      include: { student: true, group: true },
    });

    if (!enrollment) {
      throw new NotFoundException(`Enrollment not found: ${id}`);
    }

    const updated = await this.prisma.enrollment.update({
      where: { id: enrollment.id },
      data: {
        tuitionFee: dto.tuitionFee ?? enrollment.tuitionFee,
        teacherSalaryAmount:
          dto.teacherSalaryAmount !== undefined ? dto.teacherSalaryAmount : enrollment.teacherSalaryAmount,
      },
      include: { student: true, group: true },
    });

    return this.toDto(updated);
  }

  async deleteEnrollment(id: number) {
    const exists = await this.prisma.enrollment.findUnique({ where: { id: BigInt(id) } });
    if (!exists) {
      throw new NotFoundException(`Enrollment not found: ${id}`);
    }

    await this.prisma.enrollment.delete({ where: { id: exists.id } });
  }

  async getEnrollments(studentId?: number, groupId?: number) {
    if (!studentId && !groupId) {
      throw new BadRequestException('studentId or groupId must be provided');
    }

    const where: any = {};
    if (studentId) where.studentId = BigInt(studentId);
    if (groupId) where.groupId = BigInt(groupId);

    const enrollments = await this.prisma.enrollment.findMany({
      where,
      include: { student: true, group: true },
    });

    return enrollments.map((enrollment) => this.toDto(enrollment));
  }

  private toDto(enrollment: {
    id: bigint;
    studentId: bigint;
    groupId: bigint;
    tuitionFee: any;
    teacherSalaryAmount: any;
    enrolledAt: Date;
    student: { firstName: string; lastName: string; branchId: bigint };
    group: { name: string };
  }) {
    return {
      id: toId(enrollment.id),
      studentId: toId(enrollment.studentId),
      studentName: `${enrollment.student.firstName} ${enrollment.student.lastName}`,
      groupId: toId(enrollment.groupId),
      groupName: enrollment.group.name,
      tuitionFee: toNumber(enrollment.tuitionFee),
      teacherSalaryAmount: toNumber(enrollment.teacherSalaryAmount ?? 0),
      branchId: toId(enrollment.student.branchId),
      enrolledAt: enrollment.enrolledAt,
    };
  }
}
