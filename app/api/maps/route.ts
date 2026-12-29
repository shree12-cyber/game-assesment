import { getMapCatalog } from "@/lib/maps/catalog.server";
import { connection } from "next/server";

export async function GET() {
  await connection();
  return Response.json({ maps: await getMapCatalog() }, { headers: { "Cache-Control": "no-store" } });
}
