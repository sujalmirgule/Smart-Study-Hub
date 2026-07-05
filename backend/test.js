const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const sessions = await prisma.focusSession.findMany();
  console.log(sessions);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
