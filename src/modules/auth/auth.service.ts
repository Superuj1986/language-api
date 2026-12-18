import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { User } from '@prisma/client';
import { writeFile, mkdir } from 'node:fs/promises';
import { DatabaseService } from '../../core/database/database.module';
import { publicFields } from '../user/user.service';
import { CredentialsDto, SignupDto, ResetDto } from './dto/auth.dto';
import { digest, token, hashPassword, verifyPassword } from './credentials';

export const lifetime = 7 * 24 * 60 * 60 * 1000;
@Injectable()
export class AuthService {
  constructor(private readonly db: DatabaseService) {}
  async signup({ email, username, password }: SignupDto) {
    const passwordHash = await hashPassword(password);
    // Keep role assignment exclusively in PostgreSQL. The runtime role cannot insert the role column.
    const [account] = await this.db.$queryRaw<Omit<User, 'passwordHash'>[]>`
      INSERT INTO "User" (id,email,username,"passwordHash")
      VALUES (${randomUUID()}::uuid,${email},${username.trim()},${passwordHash})
      ON CONFLICT (email) DO NOTHING
      RETURNING id,email,username,role,"createdAt"`;
    if (!account) throw new ConflictException('Email already registered');
    return account;
  }
  async login({ email, password }: CredentialsDto) {
    const user = await this.db.user.findUnique({
      where: { email },
      select: { ...publicFields, passwordHash: true },
    });
    const valid = await verifyPassword(password, user?.passwordHash);
    if (!user || !valid)
      throw new UnauthorizedException('Invalid email or password');
    const { passwordHash, ...account } = user;
    const raw = token();
    await this.db.$transaction(async (tx) => {
      // Serialize with password changes to prevent a concurrent reset leaving an old login active.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${account.id}::uuid FOR UPDATE`;
      const current = await tx.user.findUnique({
        where: { id: account.id },
        select: { passwordHash: true },
      });
      if (current?.passwordHash !== passwordHash)
        throw new UnauthorizedException();
      await tx.session.deleteMany({
        where: { userId: user.id, expiresAt: { lte: new Date() } },
      });
      await tx.session.create({
        data: {
          userId: user.id,
          digest: digest(raw),
          expiresAt: new Date(Date.now() + lifetime),
        },
      });
    });
    return { account, raw };
  }
  async logout(key: string) {
    await this.db.session.deleteMany({ where: { digest: key } });
  }
  async forgot(email: string) {
    if (
      process.env.NODE_ENV !== 'development' ||
      process.env.LOCAL_EMAIL_PREVIEW !== 'true'
    )
      throw new ServiceUnavailableException(
        'Recovery delivery is not configured',
      );
    const account = await this.db.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (account) {
      const raw = token();
      const data = {
        digest: digest(raw),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      };
      await this.db.passwordReset.upsert({
        where: { userId: account.id },
        create: { ...data, userId: account.id },
        update: data,
      });
      await mkdir('.mail-preview', { recursive: true, mode: 0o700 });
      const base = process.env.CMS_ORIGIN || 'http://localhost:5173';
      await writeFile(
        '.mail-preview/' + account.id + '.txt',
        'To: ' +
          email +
          '\nReset your password within 15 minutes:\n' +
          base +
          '/reset#' +
          raw +
          '\n',
        { mode: 0o600 },
      );
    }
    return { accepted: true };
  }
  async reset(input: ResetDto) {
    const key = digest(input.token);
    const invalid = () =>
      new BadRequestException('Invalid or expired reset link');
    const record = await this.db.passwordReset.findUnique({
      where: { digest: key },
    });
    if (!record || record.expiresAt <= new Date()) throw invalid();
    const passwordHash = await hashPassword(input.password);
    await this.db.$transaction(async (tx) => {
      const used = await tx.passwordReset.deleteMany({
        where: { digest: key, expiresAt: { gt: new Date() } },
      });
      if (!used.count) throw invalid();
      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      });
      await tx.session.deleteMany({ where: { userId: record.userId } });
    });
    return { updated: true };
  }
}
