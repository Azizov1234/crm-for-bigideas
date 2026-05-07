import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class ParseOptionalIntRangePipe implements PipeTransform<string | undefined, number | undefined> {
  constructor(
    private readonly min: number,
    private readonly max: number,
  ) {}

  transform(value: string | undefined, metadata: ArgumentMetadata): number | undefined {
    const fieldName = metadata.data ?? 'value';

    if (value === undefined || value === null || value === '') {
      return undefined;
    }

    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < this.min || parsed > this.max) {
      throw new BadRequestException(`${fieldName} must be an integer between ${this.min} and ${this.max}`);
    }

    return parsed;
  }
}
