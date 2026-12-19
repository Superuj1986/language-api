import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DatabaseService } from '../../core/database/database.module';
import { AnswerDto } from './dto/attempt.dto';
import { score } from './score';

const stale = () =>
  new ConflictException(
    'This attempt has changed. Reload to see the latest answers.',
  );
const ordered = { position: 'asc' } as const;
const content = {
  sections: {
    orderBy: ordered,
    include: {
      passages: {
        orderBy: ordered,
        include: {
          groups: {
            orderBy: ordered,
            include: {
              questions: { orderBy: ordered, include: { solution: true } },
            },
          },
        },
      },
    },
  },
} as const;
const open = (userId: string, revisionId: string) => ({
  userId,
  revisionId,
  submittedAt: null,
});

@Injectable()
export class AttemptsService {
  constructor(private db: DatabaseService) {}
  async start(userId: string, testId: string) {
    const revision = await this.db.revision.findFirst({
      where: { testId },
      orderBy: { version: 'desc' },
      select: { id: true },
    });
    if (!revision) throw new NotFoundException();
    const where = open(userId, revision.id);
    const select = { id: true };
    const existing = await this.db.attempt.findFirst({ where, select });
    if (existing) return existing;
    try {
      return await this.db.attempt.create({ data: where, select });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      )
        return this.db.attempt.findFirstOrThrow({ where, select });
      throw err;
    }
  }
  async history(userId: string) {
    const rows = await this.db.attempt.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      select: {
        id: true,
        startedAt: true,
        submittedAt: true,
        score: true,
        revision: {
          select: {
            title: true,
            sections: {
              select: {
                passages: {
                  select: {
                    groups: {
                      select: { _count: { select: { questions: true } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    return rows.map(({ revision, ...row }) => ({
      ...row,
      title: revision.title,
      total: revision.sections
        .flatMap((s) => s.passages.flatMap((p) => p.groups))
        .reduce((n, g) => n + g._count.questions, 0),
    }));
  }
  async view(userId: string, id: string) {
    const run = await this.db.attempt.findFirst({
      where: { userId, id },
      include: { answers: true, revision: { include: content } },
    });
    if (!run) throw new NotFoundException();
    const { revision, startedAt, submittedAt, score, version } = run;
    const answers = new Map(run.answers.map((a) => [a.questionId, a.choice]));
    return {
      id,
      testId: revision.testId,
      title: revision.title,
      version,
      startedAt,
      submittedAt,
      score,
      serverTime: new Date(),
      passages: revision.sections.flatMap((s) =>
        s.passages.map((p) => ({
          text: p.text,
          questions: p.groups.flatMap((g) =>
            g.questions.map((q) => ({
              id: q.id,
              kind: g.kind,
              prompt: q.prompt,
              choices: q.choices,
              choice: answers.get(q.id) ?? null,
              ...(submittedAt
                ? {
                    correct: q.solution!.correct,
                    explanation: q.solution!.explanation,
                    evidence: q.solution!.evidence,
                  }
                : {}),
            })),
          ),
        })),
      ),
    };
  }
  async save(
    userId: string,
    id: string,
    { version, questionId, choice }: AnswerDto,
  ) {
    return this.db.$transaction(async (tx) => {
      const locked = await tx.attempt.updateMany({
        where: { id, userId, version, submittedAt: null },
        data: { version: { increment: 1 } },
      });
      if (!locked.count) {
        if (!(await tx.attempt.findFirst({ where: { id, userId } })))
          throw new NotFoundException();
        throw stale();
      }
      const question = await tx.question.findFirst({
        where: {
          id: questionId,
          group: {
            passage: { section: { revision: { attempts: { some: { id } } } } },
          },
        },
        select: { choices: true },
      });
      if (!question || choice >= question.choices.length)
        throw new BadRequestException('Invalid answer.');
      const key = { attemptId: id, questionId };
      await tx.answer.upsert({
        where: { attemptId_questionId: key },
        create: { ...key, choice },
        update: { choice },
      });
      return { version: version + 1 };
    });
  }
  async submit(userId: string, id: string, version: number) {
    return this.db.$transaction(async (tx) => {
      // Serialize against saves and other submissions before reading the answer snapshot.
      const locked = await tx.attempt.updateMany({
        where: { id, userId, version, submittedAt: null },
        data: { version: { increment: 1 } },
      });
      const run = await tx.attempt.findFirst({
        where: { id, userId },
        include: {
          answers: { include: { question: { include: { solution: true } } } },
        },
      });
      if (!run) throw new NotFoundException();
      if (run.submittedAt)
        return { id, score: run.score, submittedAt: run.submittedAt };
      if (!locked.count) throw stale();
      const points = score(
        run.answers.map((a) => ({
          choice: a.choice,
          correct: a.question.solution!.correct,
        })),
      );
      return tx.attempt.update({
        where: { id },
        data: { submittedAt: new Date(), score: points },
        select: { id: true, score: true, submittedAt: true },
      });
    });
  }
}
