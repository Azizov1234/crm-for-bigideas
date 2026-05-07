import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { GenerateStudentBillsDto } from './dto/generate-student-bills.dto';
import { GetDebtorsQueryDto } from './dto/get-debtors-query.dto';
import { UpdateStudentBillDto } from './dto/update-student-bill.dto';
import { StudentBillsService } from './student-bills.service';

@Controller('student-bills')
@UseGuards(AuthGuard)
@ApiTags('Student Bills')
@ApiBearerAuth()
export class StudentBillsController {
  constructor(private readonly studentBillsService: StudentBillsService) {}

  @Post('generate')
  async generateStudentBills(
    @Body() dto: GenerateStudentBillsDto,
    @CurrentUser('username') username: string,
  ) {
    return this.studentBillsService.generateMonthlyBills(username, dto);
  }

  @Get('debtors')
  async getDebtors(@Query() query: GetDebtorsQueryDto, @CurrentUser('username') username: string) {
    return this.studentBillsService.getDebtors(username, query);
  }

  @Get('student/:studentId/history')
  async getStudentDebtHistory(
    @Param('studentId', ParsePositiveIntPipe) studentId: number,
    @CurrentUser('username') username: string,
  ) {
    return this.studentBillsService.getStudentDebtHistory(username, studentId);
  }

  @Get('student/:studentId/debts')
  async getStudentDebtDetails(
    @Param('studentId', ParsePositiveIntPipe) studentId: number,
    @CurrentUser('username') username: string,
  ) {
    return this.studentBillsService.getStudentDebtDetails(username, studentId);
  }

  @Get('stats')
  async getDebtStats(@Query() query: GetDebtorsQueryDto, @CurrentUser('username') username: string) {
    return this.studentBillsService.getDebtStats(username, query);
  }

  @Put(':billId(\\d+)')
  async updateStudentBill(
    @Param('billId', ParsePositiveIntPipe) billId: number,
    @Body() dto: UpdateStudentBillDto,
    @CurrentUser('username') username: string,
  ) {
    return this.studentBillsService.updateStudentBill(username, billId, dto);
  }
}
