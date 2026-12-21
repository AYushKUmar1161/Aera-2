import { can, currentUser } from "@/lib/auth";
import { getReceipt } from "@/lib/data";

export const dynamic = "force-dynamic";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return new Response("Not signed in.", { status: 401 });
  if (!can(user, "money")) return new Response("Not allowed.", { status: 403 });
  const { id } = await params;
  const receipt = await getReceipt(id.slice(0, 60));
  if (!receipt) return new Response("Not found", { status: 404 });
  const m = /^data:([\w/+.-]+);base64,(.+)$/.exec(receipt.dataUrl);
  if (!m || !ALLOWED.has(m[1])) return new Response("Unsupported file", { status: 415 });
  return new Response(Buffer.from(m[2], "base64"), {
    headers: {
      "content-type": m[1],
      "content-disposition": `inline; filename="${receipt.name.replace(/[^\w.-]/g, "_") || "receipt"}"`,
      "x-content-type-options": "nosniff",
      "cache-control": "private, no-store",
    },
  });
}
