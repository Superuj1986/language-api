import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { IsInt, IsString, Max, Min, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { AdminGuard, SessionGuard } from '../../guards/session.guard';
import { UserService } from './user.service';
class UsersQuery {
  @IsString() @MaxLength(100) q = '';
  @Type(() => Number) @IsInt() @Min(1) @Max(1000000) page = 1;
}
@Controller('user')
@UseGuards(SessionGuard, AdminGuard)
export class UserController {
  constructor(private readonly users: UserService) {}
  @Get() list(@Query() query: UsersQuery) {
    return this.users.list(query.q, query.page);
  }
}
