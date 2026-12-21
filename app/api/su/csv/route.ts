import { can, currentUser } from "@/lib/auth";
import { periodRange } from "@/lib/dates";
import { buildCsv, CSV_TYPES, loadReportData, toCsv, type CsvType } from "@/lib/reports";

export const dynamic = "force-dynamic";

// GET /api/su/csv?type=bookings&period=this-year  (signed-in only)
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return new Response("Not signed in.", { status: 401 });
  const url = new URL(request.url);
  const type = url.searchParams.get("type") as CsvType;
  if (!can(user, type === "register" ? "front" : "money")) return new Response("Not allowed.", { status: 403 });
  if (!(type in CSV_TYPES)) return new Response("Unknown report.", { status: 400 });
  const range = periodRange(url.searchParams.get("period") ?? "this-month");
  try {
    const data = await loadReportData();
    const body = toCsv(buildCsv(type, data, range));
    const name = `aera-${type}-${range.key}-${range.from}.csv`;
    return new Response(body, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${name}"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (err) {
    console.error(err);
    return new Response("The database could not be reached.", { status: 500 });
  }
}
