import { mkdir, readdir, stat, writeFile, unlink } from "fs/promises";
import path from "path";
import { exportAll, logActivity, UserError } from "./data";
import { today } from "./dates";

// One backup file per day in <project>/backups, keeping the newest 30.
export const BACKUP_DIR = path.join(process.cwd(), "backups");
const KEEP = 30;
/** Vercel and Google Cloud have no permanent disk, so backup files only work on your own computer or server. */
export const backupsOnDisk = !process.env.VERCEL && !process.env.K_SERVICE;
const state = globalThis as unknown as { __aeraBackup?: { day: string; running: boolean } };

export async function listBackups(): Promise<{ name: string; size: number; at: string }[]> {
  if (!backupsOnDisk) return [];
  try {
    const names = (await readdir(BACKUP_DIR)).filter((n) => /^aera-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n));
    const out = await Promise.all(
      names.map(async (name) => {
        const s = await stat(path.join(BACKUP_DIR, name));
        return { name, size: s.size, at: s.mtime.toISOString() };
      }),
    );
    return out.sort((a, b) => b.name.localeCompare(a.name));
  } catch {
    return [];
  }
}

export async function writeBackup(reason: "daily" | "manual"): Promise<string> {
  if (!backupsOnDisk) throw new UserError("Backup files can't be kept on this host. Use “Download a copy” instead.");
  await mkdir(BACKUP_DIR, { recursive: true });
  const name = `aera-backup-${today()}.json`;
  const data = await exportAll();
  await writeFile(path.join(BACKUP_DIR, name), JSON.stringify(data, null, 1), "utf8");
  const all = await listBackups();
  for (const old of all.slice(KEEP)) await unlink(path.join(BACKUP_DIR, old.name)).catch(() => undefined);
  await logActivity("backup", reason === "daily" ? "Daily backup saved" : "Backup saved", name);
  return name;
}

/** Called when the dashboard opens: makes today's backup if there isn't one yet. Never throws. */
export async function ensureDailyBackup(): Promise<void> {
  if (!backupsOnDisk) return;
  const day = today();
  const s = state.__aeraBackup;
  if (s && (s.day === day || s.running)) return;
  state.__aeraBackup = { day: s?.day ?? "", running: true };
  try {
    const exists = (await listBackups()).some((b) => b.name === `aera-backup-${day}.json`);
    if (!exists) await writeBackup("daily");
    state.__aeraBackup = { day, running: false };
  } catch (err) {
    console.error("Daily backup failed:", err);
    state.__aeraBackup = { day: s?.day ?? "", running: false };
  }
}
