import type { Config } from "@netlify/functions";
import { syncAnalizLotsToDb } from "./analiz-sync-lib.mts";

export default async (req: Request) => {
  const body = await req.json().catch(() => ({}));
  const summary = await syncAnalizLotsToDb();
  console.log("Scheduled analiz sync completed:", summary, "next_run:", body?.next_run);
};

export const config: Config = {
  schedule: "*/15 * * * *"
};
