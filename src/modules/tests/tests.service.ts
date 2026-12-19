import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { DatabaseService } from '../../core/database/database.module';
import { DraftDto, UpdateDto } from './dto/draft.dto';
import { publication } from './publication';

const fields = { id: true, version: true, draft: true } as const;
const stale = () =>
  new ConflictException('This draft changed. Reload before editing again.');
@Injectable()
export class TestsService {
  constructor(private db: DatabaseService) {}
  async catalog() {
    const tests = await this.db.readingTest.findMany({
      where: { revisions: { some: {} } },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        revisions: {
          orderBy: { version: 'desc' },
          take: 1,
          select: { title: true, lesson: true },
        },
      },
    });
    return tests.map(({ id, revisions }) => ({ id, ...revisions[0] }));
  }
  async drafts() {
    const rows = await this.db.readingTest.findMany({
      select: {
        ...fields,
        revisions: {
          orderBy: { version: 'desc' },
          take: 1,
          select: { version: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map(({ id, version, draft, revisions }) => ({
      id,
      version,
      title: (draft as unknown as DraftDto).title,
      published: version === revisions[0]?.version,
    }));
  }
  async draft(id: string) {
    const row = await this.db.readingTest.findUnique({
      where: { id },
      select: fields,
    });
    if (!row) throw new NotFoundException();
    return row;
  }
  create(draft: DraftDto) {
    return this.db.readingTest.create({
      data: { draft: JSON.parse(JSON.stringify(draft)) },
      select: fields,
    });
  }
  async update(id: string, { draft, version }: UpdateDto) {
    const result = await this.db.readingTest.updateMany({
      where: { id, version },
      data: {
        draft: JSON.parse(JSON.stringify(draft)),
        version: { increment: 1 },
      },
    });
    if (!result.count) throw stale();
    return { id, version: version + 1, draft };
  }
  publish(id: string, version: number) {
    return this.db.$transaction(async (tx) => {
      const locked = await tx.readingTest.updateMany({
        where: { id, version },
        data: { updatedAt: new Date() },
      });
      if (!locked.count) throw stale();
      const existing = await tx.revision.findUnique({
        where: { testId_version: { testId: id, version } },
        select: { id: true },
      });
      if (existing) return existing;
      const { draft } = await tx.readingTest.findUniqueOrThrow({
        where: { id },
      });
      return tx.revision.create({
        data: {
          testId: id,
          version,
          ...publication(draft as unknown as DraftDto),
        },
        select: { id: true },
      });
    });
  }
}
