import { BadRequestException } from '@nestjs/common';
import type { DraftDto } from './dto/draft.dto';

export function publication(draft: DraftDto) {
  const { title, lesson, passage, questions } = draft;
  if (!title.trim() || !lesson.trim() || !passage.trim() || !questions.length)
    throw new BadRequestException(
      'Add a title, lesson, passage and at least one question.',
    );
  const groups: { kind: string; items: DraftDto['questions'] }[] = [];
  for (const [i, q] of questions.entries()) {
    const choices = q.choices.map((c) => c.trim());
    const fail = (message: string) => {
      throw new BadRequestException('Question ' + (i + 1) + ': ' + message);
    };
    if (!q.prompt.trim() || !q.explanation.trim())
      fail('Add a prompt and explanation.');
    if (!q.evidence.trim() || !passage.includes(q.evidence))
      fail('Copy an exact quote from the passage.');
    if (
      !choices[q.correct] ||
      choices.includes('') ||
      new Set(choices.map((c) => c.toLowerCase())).size !== choices.length
    )
      fail('Use distinct options and select the correct answer.');
    if (
      q.kind === 'tfng' &&
      JSON.stringify(choices) !== JSON.stringify(['True', 'False', 'Not Given'])
    )
      fail('Use True, False and Not Given in order.');
    if (groups.at(-1)?.kind !== q.kind)
      groups.push({ kind: q.kind, items: [] });
    groups.at(-1)!.items.push({ ...q, choices });
  }
  return {
    title: title.trim(),
    lesson,
    sections: {
      create: {
        position: 1,
        passages: {
          create: {
            position: 1,
            text: passage,
            groups: {
              create: groups.map(({ items, kind }, index) => ({
                kind,
                position: index + 1,
                questions: {
                  create: items.map(
                    (
                      { prompt, choices, correct, explanation, evidence },
                      j,
                    ) => ({
                      position: j + 1,
                      prompt,
                      choices,
                      solution: { create: { correct, explanation, evidence } },
                    }),
                  ),
                },
              })),
            },
          },
        },
      },
    },
  };
}
