import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class ParseIntRangePipe implements PipeTransform<string, number> {
  constructor(
    private readonly min: number,
    private readonly max: number,
  ) {}

  transform(value: string, metadata: ArgumentMetadata): number {
    const fieldName = metadata.data ?? 'value';

    if (value === undefined || value === null || value === '') {
      throw new BadRequestException(`${fieldName} is required`);
    }

    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < this.min || parsed > this.max) {
      throw new BadRequestException(`${fieldName} must be an integer between ${this.min} and ${this.max}`);
    }

    return parsed;
  }
}
