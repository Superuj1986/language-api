import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.module';
export const publicFields = {
  id: true,
  username: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

@Injectable()
export class UserService {
  constructor(private readonly db: DatabaseService) {}
  async list(query: string, page: number) {
    const contains = query.trim();
    const filter = { contains, mode: 'insensitive' as const };
    const where = { OR: [{ email: filter }, { username: filter }] };
    const [items, total] = await this.db.$transaction([
      this.db.user.findMany({
        where,
        select: publicFields,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * 20,
        take: 20,
      }),
      this.db.user.count({ where }),
    ]);
    return { items, total, page, pageSize: 20 };
  }
}
