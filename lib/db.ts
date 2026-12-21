import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

/**
 * One Firestore connection for the whole server.
 * - Local: set FIRESTORE_EMULATOR_HOST (and FIREBASE_PROJECT_ID=demo-...) and no key is needed.
 * - Real Firebase: set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.
 */
function getApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId) {
    throw new Error("Database not configured: set FIREBASE_PROJECT_ID in .env.local.");
  }
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return initializeApp({ projectId });
  }
  if (!clientEmail || !privateKey) {
    throw new Error("Database not configured: set FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY, or FIRESTORE_EMULATOR_HOST.");
  }
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId });
}

const globalDb = globalThis as unknown as { __aeraDb?: Firestore };

export function db(): Firestore {
  if (!globalDb.__aeraDb) {
    const firestore = getFirestore(getApp());
    firestore.settings({ ignoreUndefinedProperties: true });
    globalDb.__aeraDb = firestore;
  }
  return globalDb.__aeraDb;
}

export const COL = {
  bookings: "bookings",
  blocks: "blocks",
  requests: "requests",
  expenses: "expenses",
  income: "income",
  invoices: "invoices",
  reviews: "reviews",
  activity: "activity",
  settings: "settings",
  guests: "guests",
  housekeeping: "housekeeping",
  maintenance: "maintenance",
  trash: "trash",
  staff: "staff",
  tasks: "tasks",
  supplies: "supplies",
  messages: "messages",
  assistant: "assistant",
} as const;
