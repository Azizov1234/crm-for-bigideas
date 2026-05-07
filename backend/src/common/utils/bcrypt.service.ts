import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class BcryptUtilsService {
  async generateHashPass(password: string) {
    const saltRounds = Number(process.env.BCRYPT_SALT ?? 10);
    return bcrypt.hash(password, saltRounds);
  }

  async comparePasswords(password: string, hashPass: string) {
    return bcrypt.compare(password, hashPass);
  }
}
