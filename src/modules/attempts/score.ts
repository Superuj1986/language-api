export function score(questions: { choice: number | null; correct: number }[]) {
  return questions.filter((q) => q.choice === q.correct).length;
}
