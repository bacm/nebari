// Creates the account of this installation, or changes its password.
// Usage: npm run account -- <email>
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { saveAccount } from "../app/lib/account.server.ts";
import { MIN_PASSWORD_LENGTH } from "../app/lib/auth.server.ts";
import { auth, db } from "../app/lib/services.server.ts";

const email = process.argv[2];
if (!email) {
  console.error("Usage : npm run account -- <adresse e-mail>");
  process.exit(1);
}

console.log(`Mot de passe (${MIN_PASSWORD_LENGTH} caractères au moins, rien ne s'affiche) :`);
const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
const prompt = createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY });
const password = await prompt.question("");
prompt.close();

try {
  const result = await saveAccount(db, auth, { email, password });
  console.log(result === "created" ? "Compte créé." : "Mot de passe changé. Reconnectez vos appareils.");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
