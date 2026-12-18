const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient();
async function promote() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw Error('Provide an existing account email');
  await db.user.update({
    where: { email },
    data: { role: 'ADMIN' },
    select: { id: true },
  });
  console.log('Administrator role granted.');
}
promote()
  .catch(() => {
    console.error(
      'Unable to promote account. Verify the email and migration credentials.',
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
