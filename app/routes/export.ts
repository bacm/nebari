import { createReadableStreamFromReadable } from "@react-router/node";
import { createArchive } from "~/lib/archive.server";
import { dataDir, db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Route } from "./+types/export";

export async function loader({ context }: Route.LoaderArgs) {
  const now = new Date();
  const { stream, size } = await createArchive({ db, dataDir }, context.get(userContext).id, now);
  return new Response(createReadableStreamFromReadable(stream), {
    headers: {
      "content-type": "application/zip",
      "content-length": String(size),
      "content-disposition": `attachment; filename="nebari-${now.toISOString().slice(0, 10)}.zip"`,
    },
  });
}
