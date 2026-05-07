import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export interface IJwtPayload {
  sub: string;
  username: string;
  role: string;
}

@Injectable()
export class JwtUtilsService {
  constructor(private readonly jwt: JwtService) {}

  generateToken(payload: IJwtPayload): string {
    return this.jwt.sign(payload);
  }

  verifyToken(token: string): IJwtPayload {
    try {
      return this.jwt.verify(token);
    } catch {
      throw new UnauthorizedException("Yaroqsiz yoki muddati o'tgan token");
    }
  }
}
