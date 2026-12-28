// Puts an export back into an empty installation.
// Usage: npm run restore -- <archive.zip>
import { restoreArchive, RestoreError } from "../app/lib/restore.server.ts";
import { dataDir, db } from "../app/lib/services.server.ts";

const file = process.argv[2];
if (!file) {
  console.error("Usage : npm run restore -- <archive.zip>");
  process.exit(1);
}

try {
  const { trees, events, measures, designs, photos } = await restoreArchive({ db, dataDir }, file, (done, total) => {
    if (done % 25 === 0 || done === total) console.log(`Photos : ${done} sur ${total}`);
  });
  console.log(`Restauration terminée. Arbres : ${trees}, événements : ${events}, mesures : ${measures}, futurs : ${designs}, photos : ${photos}.`);
} catch (error) {
  console.error(error instanceof RestoreError ? error.message : error);
  console.error("Rien n'a été restauré.");
  process.exit(1);
}
