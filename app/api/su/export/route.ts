import { can, currentUser } from "@/lib/auth";
import { exportAll } from "@/lib/data";
import { today } from "@/lib/dates";

export const dynamic = "force-dynamic";

// Download every record as one JSON file (a backup).
export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("Not signed in.", { status: 401 });
  if (!can(user, "owner")) return new Response("Not allowed.", { status: 403 });
  const body = JSON.stringify(await exportAll(), null, 2);
  return new Response(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="aeraliving-backup-${today()}.json"`,
      "cache-control": "no-store",
    },
  });
}
