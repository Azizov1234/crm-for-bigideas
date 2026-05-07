import { AttendanceStatus, Prisma } from '@prisma/client';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toId } from '../../common/utils/format.util';
import { BulkAttendanceRequestDto, MarkAttendanceRequestDto } from './dto/attendance.dto';

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  async getGroupBranchId(groupId: number): Promise<number> {
    const group = await this.prisma.group.findUnique({ where: { id: BigInt(groupId) } });
    if (!group || group.deleted) {
      throw new NotFoundException(`Guruh topilmadi: ${groupId}`);
    }
    return Number(group.branchId);
  }

  async markBulkAttendance(dto: BulkAttendanceRequestDto) {
    const group = await this.prisma.group.findUnique({ where: { id: BigInt(dto.groupId) } });
    if (!group || group.deleted) {
      throw new NotFoundException(`Guruh topilmadi: ${dto.groupId}`);
    }

    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Filial topilmadi: ${dto.branchId}`);
    }

    const attendanceDate = new Date(dto.attendanceDate);
    const savedAttendances: any[] = [];
    let presentCount = 0;
    let absentCount = 0;

    for (const item of dto.attendances) {
      const student = await this.prisma.student.findUnique({ where: { id: BigInt(item.studentId) } });
      if (!student || student.deleted) {
        throw new NotFoundException(`O'quvchi topilmadi: ${item.studentId}`);
      }

      const existing = await this.prisma.attendance.findFirst({
        where: {
          studentId: student.id,
          groupId: group.id,
          attendanceDate,
        },
      });

      const status = item.status.toUpperCase() as AttendanceStatus;

      const attendance = existing
        ? await this.prisma.attendance.update({
            where: { id: existing.id },
            data: { status, note: item.note ?? null },
            include: { student: true, group: true, branch: true },
          })
        : await this.prisma.attendance.create({
            data: {
              studentId: student.id,
              groupId: group.id,
              attendanceDate,
              status,
              note: item.note ?? null,
              branchId: branch.id,
            },
            include: { student: true, group: true, branch: true },
          });

      savedAttendances.push(this.toDto(attendance));

      if (attendance.status === AttendanceStatus.PRESENT) {
        presentCount += 1;
      } else {
        absentCount += 1;
      }
    }

    return {
      groupId: toId(group.id),
      groupName: group.name,
      attendanceDate,
      totalStudents: savedAttendances.length,
      totalPresent: presentCount,
      totalAbsent: absentCount,
      attendances: savedAttendances,
      message: `Davomat muvaffaqiyatli saqlandi! Jami: ${savedAttendances.length}, Kelgan: ${presentCount}, Kelmagan: ${absentCount}`,
    };
  }

  async markAttendance(dto: MarkAttendanceRequestDto) {
    const student = await this.prisma.student.findUnique({ where: { id: BigInt(dto.studentId) } });
    if (!student || student.deleted) {
      throw new NotFoundException(`O'quvchi topilmadi: ${dto.studentId}`);
    }

    const group = await this.prisma.group.findUnique({ where: { id: BigInt(dto.groupId) } });
    if (!group || group.deleted) {
      throw new NotFoundException(`Guruh topilmadi: ${dto.groupId}`);
    }

    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Filial topilmadi: ${dto.branchId}`);
    }

    const attendanceDate = new Date(dto.attendanceDate);
    const existing = await this.prisma.attendance.findFirst({
      where: {
        studentId: student.id,
        groupId: group.id,
        attendanceDate,
      },
    });

    const status = dto.status.toUpperCase() as AttendanceStatus;

    const attendance = existing
      ? await this.prisma.attendance.update({
          where: { id: existing.id },
          data: {
            status,
            note: dto.note ?? null,
          },
          include: { student: true, group: true, branch: true },
        })
      : await this.prisma.attendance.create({
          data: {
            studentId: student.id,
            groupId: group.id,
            attendanceDate,
            status,
            note: dto.note ?? null,
            branchId: branch.id,
          },
          include: { student: true, group: true, branch: true },
        });

    return this.toDto(attendance);
  }

  async getAttendanceByGroupAndDate(groupId: number, date: Date) {
    const rows = await this.prisma.attendance.findMany({
      where: {
        groupId: BigInt(groupId),
        attendanceDate: date,
      },
      include: { student: true, group: true, branch: true },
    });

    return rows.map((row) => this.toDto(row));
  }

  async getStudentAttendanceByMonth(studentId: number, groupId: number, year: number, month: number) {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const rows = await this.prisma.attendance.findMany({
      where: {
        studentId: BigInt(studentId),
        groupId: BigInt(groupId),
        attendanceDate: { gte: start, lte: end },
      },
      include: { student: true, group: true, branch: true },
      orderBy: { attendanceDate: 'desc' },
    });

    return rows.map((row) => this.toDto(row));
  }

  async getGroupAttendanceSummary(groupId: number, year: number, month: number) {
    const group = await this.prisma.group.findUnique({ where: { id: BigInt(groupId) } });
    if (!group || group.deleted) {
      throw new NotFoundException(`Guruh topilmadi: ${groupId}`);
    }

    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const enrollments = await this.prisma.enrollment.findMany({
      where: { groupId: group.id },
      include: { student: true },
    });

    const summaries: any[] = [];

    for (const enrollment of enrollments) {
      const student = enrollment.student;

      const presentDays = await this.prisma.attendance.count({
        where: {
          studentId: student.id,
          groupId: group.id,
          status: AttendanceStatus.PRESENT,
          attendanceDate: { gte: start, lte: end },
        },
      });

      const absentDays = await this.prisma.attendance.count({
        where: {
          studentId: student.id,
          groupId: group.id,
          status: AttendanceStatus.ABSENT,
          attendanceDate: { gte: start, lte: end },
        },
      });

      const totalDays = presentDays + absentDays;
      const attendancePercentage = totalDays > 0 ? Number(((presentDays * 100) / totalDays).toFixed(2)) : 0;

      summaries.push({
        studentId: toId(student.id),
        studentName: `${student.firstName} ${student.lastName}`,
        phoneNumber: student.phoneNumber,
        totalPresent: presentDays,
        totalAbsent: absentDays,
        totalDays,
        attendancePercentage,
      });
    }

    return summaries;
  }

  async getAttendanceById(id: number) {
    const row = await this.prisma.attendance.findUnique({
      where: { id: BigInt(id) },
      include: { student: true, group: true, branch: true },
    });
    if (!row) {
      throw new NotFoundException(`Davomat topilmadi: ${id}`);
    }
    return this.toDto(row);
  }

  async deleteAttendance(id: number) {
    const row = await this.prisma.attendance.findUnique({ where: { id: BigInt(id) } });
    if (!row) {
      throw new NotFoundException(`Davomat topilmadi: ${id}`);
    }

    await this.prisma.attendance.delete({ where: { id: row.id } });
  }

  private toDto(attendance: {
    id: bigint;
    studentId: bigint;
    groupId: bigint;
    attendanceDate: Date;
    status: AttendanceStatus;
    note: string | null;
    branchId: bigint;
    createdAt: Date;
    student: { firstName: string; lastName: string };
    group: { name: string };
    branch: { name: string };
  }) {
    return {
      id: toId(attendance.id),
      studentId: toId(attendance.studentId),
      studentName: `${attendance.student.firstName} ${attendance.student.lastName}`,
      groupId: toId(attendance.groupId),
      groupName: attendance.group.name,
      attendanceDate: attendance.attendanceDate,
      status: attendance.status,
      note: attendance.note,
      branchId: toId(attendance.branchId),
      branchName: attendance.branch.name,
      createdAt: attendance.createdAt,
    };
  }
}
