import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import type { Request } from 'express';
import { DatabaseService } from '../core/database/database.module';
import { digest } from '../modules/auth/credentials';
import { publicFields } from '../modules/user/user.service';
import type { Prisma } from '@prisma/client';

export type SignedRequest = Request & {
  account: Prisma.UserGetPayload<{ select: typeof publicFields }>;
};
export function sessionDigest(req: Request) {
  const value = req.headers.cookie?.match(
    /(?:^|;\s*)language_sid=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  if (!value) throw new UnauthorizedException();
  return digest(value);
}
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly db: DatabaseService) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<SignedRequest>();
    const session = await this.db.session.findUnique({
      where: { digest: sessionDigest(req) },
      select: { expiresAt: true, user: { select: publicFields } },
    });
    if (!session || session.expiresAt <= new Date())
      throw new UnauthorizedException();
    req.account = session.user;
    return true;
  }
}
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    if (ctx.switchToHttp().getRequest<SignedRequest>().account.role !== 'ADMIN')
      throw new ForbiddenException();
    return true;
  }
}
