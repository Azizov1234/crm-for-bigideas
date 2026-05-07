import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ example: '7f3e9fc1-5330-4d9d-92d9-22aa29b8b2f2' })
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

