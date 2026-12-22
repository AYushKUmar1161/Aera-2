// Builds the settings file to import into Vercel. Runs only on this computer; nothing is sent anywhere.
// Usage: node scripts/online-settings.mjs [folder with the Firebase key file, default: Downloads]
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";

const folder = path.resolve(process.argv[2] || path.join(homedir(), "Downloads"));
const stop = (msg) => { console.error("\n" + msg); process.exit(1); };

const keys = readdirSync(folder)
  .filter((n) => /-firebase-adminsdk-.*\.json$/i.test(n))
  .map((n) => path.join(folder, n))
  .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
let key;
for (const file of keys) {
  try {
    const k = JSON.parse(readFileSync(file, "utf8"));
    if (k.project_id === "aeraliving-stays" && k.client_email && k.private_key) { key = k; break; }
  } catch {}
}
if (!key) stop(`No AeraLiving Firebase key file found in ${folder}.\nIn Firebase: Project settings > Service accounts > Generate new private key, then run this again.`);

const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = (await rl.question("Choose a NEW dashboard password for the online site (12 or more characters): ")).trim();
rl.close();
if (password.length < 12) stop("That password is too short. Run this again and use 12 or more characters.");
if (/["'`\\$#\r\n]/.test(password)) stop("Please avoid quotes, $, # and \\ in the password. Run this again.");

const local = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
const groq = local.match(/^GROQ_API_KEY=(.+)$/m)?.[1].trim();
const lines = [
  `SU_PASSWORD="${password}"`,
  `SU_SESSION_SECRET="${randomBytes(48).toString("base64url")}"`,
  `FIREBASE_CLIENT_EMAIL="${key.client_email}"`,
  `FIREBASE_PRIVATE_KEY="${key.private_key.replace(/\r?\n/g, "\\n")}"`,
  ...(groq ? [`GROQ_API_KEY="${groq}"`] : []),
];
const out = path.join(folder, "aeraliving-online.env");
writeFileSync(out, lines.join("\n") + "\n", { encoding: "utf8", mode: 0o600 });
console.log(`\nDone: ${out}\nImport it in Vercel > aeraliving > Settings > Environment Variables, save, then redeploy.`);
console.log("After that, delete this file and the Firebase key file: both give full access to your data.");
