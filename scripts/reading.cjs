const { PrismaClient } = require('@prisma/client');
const { publication } = require('../dist/modules/tests/publication');
const draft = require('../prisma/reading.json');
const db = new PrismaClient();
const id = '676660eb-5bb7-49a9-b65f-32404bf404af';
async function seed() {
  if (await db.readingTest.findUnique({ where: { id } })) return;
  await db.readingTest.create({
    data: {
      id,
      draft,
      revisions: { create: { version: 1, ...publication(draft) } },
    },
  });
  console.log('Published the Reading pilot.');
}
seed().finally(() => db.$disconnect());
