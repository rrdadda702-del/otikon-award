import 'dotenv/config';
import { prisma } from '../lib/prisma';
import { runAnimeImportJob } from '../lib/importer';
import { populateComprehensiveNominees } from '../prisma/seed';

async function run() {
  const job = await runAnimeImportJob({
    mode: 'full_2026',
    maxPages: 2,
    includeRichDetails: true,
  });
  console.log('2026 Import job completed:', job);

  const edition = await prisma.awardEdition.findUnique({ where: { year: 2026 } });
  const admin = await prisma.user.findFirst({ where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } } });
  if (edition && admin) {
    await populateComprehensiveNominees(edition.id, admin.id);
    console.log('Refreshed 2026 nominee slate.');
  }
}

run()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
