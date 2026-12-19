import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import type { SignedRequest } from './session.guard';
@Injectable()
export class EditorGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const { role } = ctx.switchToHttp().getRequest<SignedRequest>().account;
    if (role !== 'EDITOR' && role !== 'ADMIN') throw new ForbiddenException();
    return true;
  }
}
