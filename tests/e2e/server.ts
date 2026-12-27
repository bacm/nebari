// Starts the built app with an empty database and one known account.
import { rmSync } from "node:fs";
import { TEST_ACCOUNT } from "./account.ts";

rmSync(process.env.NEBARI_DATA_DIR!, { recursive: true, force: true });

const { saveAccount } = await import("../../app/lib/account.server.ts");
const { auth, db } = await import("../../app/lib/services.server.ts");
await saveAccount(db, auth, TEST_ACCOUNT);
db.$client.close();

process.env.NODE_ENV = "production";
await import("../../server/index.ts");
