import { existsSync } from "fs";
import { homedir } from "os";
import { join } from "path";
import Anthropic from "@anthropic-ai/sdk";
import type { BetaContentBlockParam, BetaMessageParam, BetaTool, BetaToolResultBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { db, COL } from "./db";
import { getProperties, listBlocks, listBookings, listExpenses, listIncome, propertyName } from "./data";
import { addDays, nightsBetween, periodRange, PERIODS, today } from "./dates";
import { quoteStay } from "./pricing";
import { summarize } from "./stats";
import { remindersFor } from "./reminders";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, SOURCES, type Booking } from "./types";

// "Bro", the owner's chat assistant (the floating button in the dashboard). The loop runs here in the app (Messages API + our own tools).
// Read tools answer straight away; write tools stop and wait for the owner to confirm in the UI,
// and then run the same server actions the dashboard buttons use. It cannot delete or send anything.

const MODEL = "claude-opus-5-5";
const MAX_STEPS = 8;
const MAX_STORED = 700_000; // characters of conversation kept in one Firestore document

/* ------------------------------------------------------------------ set-up check */

/** True when the SDK can find credentials: an API key in .env.local, or an `ant auth login` sign-in. */
/** Which service runs Bro: Groq when GROQ_API_KEY is set, otherwise Claude (Anthropic). */
export function assistantEngine(): "groq" | "anthropic" {
  return process.env.GROQ_API_KEY ? "groq" : "anthropic";
}

export function assistantReady(): boolean {
  if (process.env.GROQ_API_KEY) return true;
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) return true;
  const dirs = [join(homedir(), ".config", "anthropic")];
  if (process.env.APPDATA) dirs.push(join(process.env.APPDATA, "anthropic"));
  if (process.env.XDG_CONFIG_HOME) dirs.push(join(process.env.XDG_CONFIG_HOME, "anthropic"));
  return dirs.some((d) => existsSync(d));
}

/* ------------------------------------------------------------------ stored conversation */

export type Pending = { id: string; name: WriteTool; input: Record<string, unknown>; summary: string };
type Stored = { messages: BetaMessageParam[]; pending: Pending[]; prepared: BetaToolResultBlockParam[]; notice?: string; updatedAt: string };

const ref = () => db().collection(COL.assistant).doc(assistantEngine() === "groq" ? "groq" : "current");

async function load(): Promise<Stored> {
  const snap = await ref().get();
  const raw = snap.data()?.json as string | undefined;
  if (!raw) return { messages: [], pending: [], prepared: [], updatedAt: "" };
  try {
    return JSON.parse(raw) as Stored;
  } catch {
    return { messages: [], pending: [], prepared: [], updatedAt: "" };
  }
}

async function save(s: Stored): Promise<void> {
  s.updatedAt = new Date().toISOString();
  const json = JSON.stringify(s);
  if (json.length > MAX_STORED) throw new Error("This chat is too long now. Press “New chat” to start again.");
  await ref().set({ json });
}

export async function clearConversation(): Promise<void> {
  await ref().delete();
}

/* ------------------------------------------------------------------ what the UI shows */

export type ChatLine = { role: "user" | "assistant"; text: string; used: string[] };
export type ChatView = { lines: ChatLine[]; pending: Pending[]; notice?: string };

const TOOL_LABEL: Record<string, string> = {
  get_today: "Checked today",
  find_bookings: "Looked up bookings",
  check_availability: "Checked availability",
  money_summary: "Checked the money",
  list_properties: "Checked properties",
  list_reminders: "Checked reminders",
  create_booking: "Booking",
  block_dates: "Blocking dates",
  record_payment: "Payment",
  add_expense: "Expense",
};

export function toView(s: Stored): ChatView {
  const lines: ChatLine[] = [];
  for (const m of s.messages) {
    const blocks: BetaContentBlockParam[] = typeof m.content === "string" ? [{ type: "text", text: m.content }] : (m.content ?? []);
    const text = blocks.filter((b): b is Extract<BetaContentBlockParam, { type: "text" }> => b.type === "text").map((b) => b.text).join("\n").trim();
    const used = blocks.filter((b): b is Extract<BetaContentBlockParam, { type: "tool_use" }> => b.type === "tool_use").map((b) => TOOL_LABEL[b.name] ?? b.name);
    if (m.role === "user" && text) lines.push({ role: "user", text, used: [] });
    if (m.role === "assistant" && (text || used.length)) {
      const last = lines[lines.length - 1];
      // Steps of one answer show as one bubble.
      if (last?.role === "assistant") {
        last.text = [last.text, text].filter(Boolean).join("\n\n");
        last.used.push(...used);
      } else lines.push({ role: "assistant", text, used });
    }
  }
  for (const l of lines) l.used = [...new Set(l.used)];
  return { lines, pending: s.pending, notice: s.notice };
}

async function currentViewClaude(): Promise<ChatView> {
  return toView(await load());
}

/* ------------------------------------------------------------------ tools */

const READ_TOOLS = ["get_today", "find_bookings", "check_availability", "money_summary", "list_properties", "list_reminders"] as const;
const WRITE_TOOLS = ["create_booking", "block_dates", "record_payment", "add_expense"] as const;
type WriteTool = (typeof WRITE_TOOLS)[number];

const date = { type: "string", description: "A date as YYYY-MM-DD." } as const;

const TOOLS: BetaTool[] = [
  { name: "get_today", description: "Today's arrivals, departures, guests staying tonight and tomorrow's arrivals. Call this for any question about today, tonight or tomorrow.", input_schema: { type: "object", properties: {} } },
  {
    name: "find_bookings",
    description: "Search bookings by guest name and/or dates and/or property. Call this before recording a payment (to get the booking id) and whenever the owner asks about a guest or a date range.",
    input_schema: {
      type: "object",
      properties: {
        guest_name: { type: "string", description: "Part of the guest's name, any case." },
        property: { type: "string", description: "Property slug from list_properties." },
        from: { ...date, description: "Stays that end after this date (YYYY-MM-DD)." },
        to: { ...date, description: "Stays that start before this date (YYYY-MM-DD)." },
        include_cancelled: { type: "boolean" },
      },
    },
  },
  {
    name: "check_availability",
    description: "Is a property free for these dates, and what would the stay cost at the current prices? Call this before suggesting or creating a booking.",
    input_schema: { type: "object", properties: { property: { type: "string" }, check_in: date, check_out: date }, required: ["property", "check_in", "check_out"] },
  },
  {
    name: "money_summary",
    description: "Revenue (by check-in date), amount collected, other income, expenses, profit and occupancy for a period, optionally one property. Call this for any money or occupancy question.",
    input_schema: {
      type: "object",
      properties: { period: { type: "string", enum: PERIODS.map((p) => p.key) }, property: { type: "string", description: "Property slug; leave out for all." } },
      required: ["period"],
    },
  },
  { name: "list_properties", description: "The properties: slug, name, whether taking bookings, and nightly price.", input_schema: { type: "object", properties: {} } },
  { name: "list_reminders", description: "Open to-dos and automatic reminders (Form C to file, deposits to return, supplies running low).", input_schema: { type: "object", properties: {} } },
  {
    name: "create_booking",
    description: "Create a confirmed booking. The owner must confirm it in the app before it is made, so call it once you have the property, guest name and dates. Leave amount out to use the property's price rules.",
    input_schema: {
      type: "object",
      properties: {
        property: { type: "string" },
        guest_name: { type: "string" },
        phone: { type: "string" },
        email: { type: "string" },
        guests: { type: "integer", minimum: 1 },
        check_in: { ...date, description: "Arrival day (YYYY-MM-DD)." },
        check_out: { ...date, description: "Departure day (YYYY-MM-DD); the night before it is the last night of the stay." },
        amount: { type: "number", description: "Total in rupees; leave out to use the price rules." },
        source: { type: "string", enum: [...SOURCES] },
        notes: { type: "string" },
      },
      required: ["property", "guest_name", "check_in", "check_out"],
    },
  },
  {
    name: "block_dates",
    description: "Block dates on a property so it can't be booked (repairs, own use). The owner confirms first. `start` is the first blocked night; `end` is the day it is free again, i.e. the day AFTER the last blocked night. Example: blocking the nights of 10 and 11 January means start 2027-01-10, end 2027-01-12. If the owner says \"from the 10th to the 12th\" without saying nights, treat the 12th as the day it is free again.",
    input_schema: { type: "object", properties: { property: { type: "string" }, start: { ...date, description: "First blocked night (YYYY-MM-DD)." }, end: { ...date, description: "Day after the last blocked night: the day it is free again (YYYY-MM-DD)." }, reason: { type: "string" } }, required: ["property", "start", "end"] },
  },
  {
    name: "record_payment",
    description: "Record money received from a guest for a booking. Get the booking id from find_bookings first. The owner confirms first.",
    input_schema: {
      type: "object",
      properties: { booking_id: { type: "string" }, amount: { type: "number" }, method: { type: "string", enum: [...PAYMENT_METHODS] }, note: { type: "string" } },
      required: ["booking_id", "amount"],
    },
  },
  {
    name: "add_expense",
    description: "Record an expense. The owner confirms first.",
    input_schema: {
      type: "object",
      properties: {
        date,
        amount: { type: "number" },
        category: { type: "string", enum: [...EXPENSE_CATEGORIES] },
        property: { type: "string", description: "Property slug, or \"general\" for shared costs." },
        merchant: { type: "string" },
        notes: { type: "string" },
      },
      required: ["date", "amount", "category"],
    },
  },
];

const money = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

function bookingRow(b: Booking) {
  return {
    id: b.id,
    guest: b.guestName,
    phone: b.phone,
    property: propertyName(b.propertySlug),
    property_slug: b.propertySlug,
    check_in: b.checkIn,
    check_out: b.checkOut,
    nights: b.nights,
    guests: b.guests,
    total: b.amount,
    paid: b.amountPaid,
    due: Math.max(0, b.amount - b.amountPaid),
    status: b.status,
    source: b.source,
  };
}

async function runRead(name: string, input: Record<string, unknown>): Promise<unknown> {
  const t = today();
  switch (name) {
    case "get_today": {
      const all = await listBookings();
      return {
        today: t,
        arriving_today: all.filter((b) => b.checkIn === t).map(bookingRow),
        leaving_today: all.filter((b) => b.checkOut === t).map(bookingRow),
        staying_tonight: all.filter((b) => b.checkIn <= t && b.checkOut > t).map(bookingRow),
        arriving_tomorrow: all.filter((b) => b.checkIn === addDays(t, 1)).map(bookingRow),
      };
    }
    case "find_bookings": {
      const q = str(input.guest_name, 80).toLowerCase();
      const from = isDay(input.from) ? input.from : "";
      const to = isDay(input.to) ? input.to : "";
      const list = (await listBookings({ includeCancelled: input.include_cancelled === true }))
        .filter((b) => (!q || b.guestName.toLowerCase().includes(q)) && (!str(input.property) || b.propertySlug === str(input.property)) && (!from || b.checkOut > from) && (!to || b.checkIn < to))
        .sort((a, b) => a.checkIn.localeCompare(b.checkIn));
      return { count: list.length, bookings: list.slice(0, 30).map(bookingRow), note: list.length > 30 ? "Only the first 30 are shown; narrow the search." : undefined };
    }
    case "check_availability": {
      const props = await getProperties();
      const p = props.find((x) => x.slug === str(input.property));
      if (!p) return { error: `Unknown property. Use one of: ${props.map((x) => x.slug).join(", ")}` };
      if (!isDay(input.check_in) || !isDay(input.check_out) || input.check_out <= input.check_in) return { error: "check_out must be after check_in (YYYY-MM-DD)." };
      const [bookings, blocks] = await Promise.all([listBookings({ property: p.slug }), listBlocks({ property: p.slug })]);
      const ci = input.check_in;
      const co = input.check_out;
      const clashes = [
        ...bookings.filter((b) => b.checkIn < co && b.checkOut > ci).map((b) => `booked by ${b.guestName} ${b.checkIn} to ${b.checkOut}`),
        ...blocks.filter((k) => k.start < co && k.end > ci).map((k) => `blocked ${k.start} to ${k.end}${k.reason ? ` (${k.reason})` : ""}`),
      ];
      const quote = quoteStay(p.pricing, ci, co);
      return { property: p.name, nights: nightsBetween(ci, co), free: clashes.length === 0, clashes, price: quote.total, price_breakdown: quote.groups, discount: quote.discount, taking_bookings: p.active };
    }
    case "money_summary": {
      const range = periodRange(str(input.period));
      const slug = str(input.property);
      const [props, bookings, blocks, expenses, income] = await Promise.all([getProperties(), listBookings(), listBlocks(), listExpenses(), listIncome()]);
      const only = <T extends { propertySlug: string }>(l: T[]) => (slug ? l.filter((x) => x.propertySlug === slug) : l);
      const s = summarize({ from: range.from, to: range.to, bookings: only(bookings), blocks: only(blocks), expenses: only(expenses), income: only(income), properties: slug ? props.filter((p) => p.slug === slug) : props });
      return { period: range.label, from: range.from, to_exclusive: range.to, property: slug ? propertyName(slug) : "all", ...s };
    }
    case "list_properties":
      return (await getProperties()).map((p) => ({ slug: p.slug, name: p.name, city: p.city, taking_bookings: p.active, price_per_night: p.pricePerNight, max_guests: p.guests }));
    case "list_reminders": {
      const r = await remindersFor({ id: "owner", name: "Owner", role: "owner" });
      const task = (x: { title: string; due: string; propertySlug: string }) => ({ title: x.title, due: x.due, property: x.propertySlug ? propertyName(x.propertySlug) : "" });
      return { overdue: r.overdue.map(task), today: r.today.map(task), upcoming: r.upcoming.map(task), automatic: r.auto.map((a) => ({ title: a.title, detail: a.detail })) };
    }
  }
  return { error: "Unknown tool." };
}

/** Check a write tool's input and describe it for the confirmation card. Returns an error text when it can't run. */
async function prepareWrite(name: WriteTool, input: Record<string, unknown>): Promise<{ summary: string } | { error: string }> {
  const props = await getProperties();
  const prop = (slug: unknown) => props.find((p) => p.slug === str(slug));
  switch (name) {
    case "create_booking": {
      const p = prop(input.property);
      if (!p) return { error: `Unknown property. Use one of: ${props.map((x) => x.slug).join(", ")}` };
      if (!str(input.guest_name)) return { error: "guest_name is required." };
      if (!isDay(input.check_in) || !isDay(input.check_out) || input.check_out <= input.check_in) return { error: "check_out must be after check_in (YYYY-MM-DD)." };
      const total = typeof input.amount === "number" && input.amount >= 0 ? input.amount : quoteStay(p.pricing, input.check_in, input.check_out).total;
      const n = nightsBetween(input.check_in, input.check_out);
      return { summary: `New booking: ${str(input.guest_name)} at ${p.name}, ${input.check_in} to ${input.check_out} (${n} night${n === 1 ? "" : "s"}), ${money(total)}${typeof input.amount === "number" ? "" : " from the price rules"}.` };
    }
    case "block_dates": {
      const p = prop(input.property);
      if (!p) return { error: "Unknown property." };
      if (!isDay(input.start) || !isDay(input.end) || input.end <= input.start) return { error: "end must be after start (YYYY-MM-DD)." };
      const n = nightsBetween(input.start, input.end);
      return { summary: `Block ${p.name} for ${n} night${n === 1 ? "" : "s"}: ${input.start} to ${addDays(input.end, -1)}, free again on ${input.end}${str(input.reason) ? ` (${str(input.reason)})` : ""}.` };
    }
    case "record_payment": {
      const all = await listBookings();
      const b = all.find((x) => x.id === str(input.booking_id));
      if (!b) return { error: "No booking with that id. Use find_bookings first." };
      if (typeof input.amount !== "number" || input.amount <= 0) return { error: "amount must be above zero." };
      return { summary: `Payment of ${money(input.amount)} by ${str(input.method) || "UPI"} from ${b.guestName} (${propertyName(b.propertySlug)}, ${b.checkIn}). ${money(Math.max(0, b.amount - b.amountPaid))} is due now.` };
    }
    case "add_expense": {
      if (!isDay(input.date)) return { error: "date must be YYYY-MM-DD." };
      if (typeof input.amount !== "number" || input.amount <= 0) return { error: "amount must be above zero." };
      const where = str(input.property) && str(input.property) !== "general" ? prop(input.property)?.name : "shared costs";
      if (!where) return { error: "Unknown property." };
      return { summary: `Expense of ${money(input.amount)} for ${str(input.category) || "Other"}${str(input.merchant) ? ` at ${str(input.merchant)}` : ""} on ${input.date}, ${where}.` };
    }
  }
}

/* ------------------------------------------------------------------ the loop */

function systemPrompt(): string {
  return [
    "You are Bro, the friendly chat assistant inside the owner dashboard of AeraLiving, a small group of holiday homes in India. If asked your name, you are Bro.",
    "Answer the owner's questions from the tools, never from memory: look things up before you answer.",
    "Money is in Indian rupees (₹, Indian digit grouping). Bookings count in the month guests arrive. A stay runs from check-in to the check-out day, which is not a night.",
    "To change anything use the write tools; each one waits for the owner to press Confirm in the app, so call it as soon as you have what it needs rather than asking for permission in words. You cannot delete anything or send messages to guests: if asked, say how to do it in the dashboard.",
    "Keep answers short and plain: a few sentences or a short list, no tables, no markdown headings.",
  ].join("\n");
}

let client: Anthropic | null = null;
const api = () => (client ??= new Anthropic());

/** Ask the model until it finishes or a write tool waits for confirmation. */
async function advance(s: Stored): Promise<void> {
  s.notice = undefined;
  for (let step = 0; step < MAX_STEPS; step++) {
    const res = await api().beta.messages.create({
      model: MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: [
        { type: "text", text: systemPrompt(), cache_control: { type: "ephemeral" } },
        { type: "text", text: `Today is ${today()} (India).` },
      ],
      tools: TOOLS,
      messages: s.messages,
    });
    if (res.stop_reason === "refusal") {
      // Don't keep a turn that may hold a half-written tool call.
      s.notice = "Bro can't help with that request.";
      return;
    }
    if (res.stop_reason === "max_tokens") {
      s.notice = "The answer was too long and got cut off. Try asking for less at once.";
      return;
    }
    s.messages.push({ role: "assistant", content: res.content as BetaContentBlockParam[] });
    if (res.stop_reason !== "tool_use") return;

    const results: BetaToolResultBlockParam[] = [];
    const pending: Pending[] = [];
    for (const block of res.content) {
      if (block.type !== "tool_use") continue;
      const input = (block.input && typeof block.input === "object" ? block.input : {}) as Record<string, unknown>;
      if ((READ_TOOLS as readonly string[]).includes(block.name)) {
        try {
          results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(await runRead(block.name, input)) });
        } catch (err) {
          results.push({ type: "tool_result", tool_use_id: block.id, is_error: true, content: err instanceof Error ? err.message : "Failed." });
        }
      } else if ((WRITE_TOOLS as readonly string[]).includes(block.name)) {
        const prep = await prepareWrite(block.name as WriteTool, input).catch((e: unknown) => ({ error: e instanceof Error ? e.message : "Failed." }));
        if ("error" in prep) results.push({ type: "tool_result", tool_use_id: block.id, is_error: true, content: prep.error });
        else pending.push({ id: block.id, name: block.name as WriteTool, input, summary: prep.summary });
      } else {
        results.push({ type: "tool_result", tool_use_id: block.id, is_error: true, content: "Unknown tool." });
      }
    }
    if (pending.length) {
      s.pending = pending;
      s.prepared = results;
      return;
    }
    s.messages.push({ role: "user", content: results });
  }
  s.notice = "Bro took too many steps. Try a simpler question.";
}

function friendly(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return "Bro isn't signed in: run `ant auth login` (or set ANTHROPIC_API_KEY in .env.local) and restart.";
  if (err instanceof Anthropic.RateLimitError) return "Too many requests right now. Wait a minute and try again.";
  if (err instanceof Anthropic.APIError) return `Bro's service said: ${err.message}`;
  return err instanceof Error ? err.message : "Something went wrong.";
}

/** The owner sends a message. Any change still waiting for confirmation is treated as declined. */
async function sendMessageClaude(text: string): Promise<ChatView> {
  const s = await load();
  const words = text.trim().slice(0, 4000);
  if (!words) return toView(s);
  const declined: BetaToolResultBlockParam[] = s.pending.map((p) => ({ type: "tool_result", tool_use_id: p.id, content: "The owner did not confirm this and wrote a new message instead. Nothing was changed." }));
  const results = [...s.prepared, ...declined];
  s.pending = [];
  s.prepared = [];
  s.messages.push({ role: "user", content: [...results, { type: "text", text: words }] });
  try {
    await advance(s);
  } catch (err) {
    s.notice = friendly(err);
  }
  await save(s);
  return toView(s);
}

/** The owner presses Confirm or Cancel on a change card. */
async function decideClaude(id: string, approve: boolean, execute: (p: Pending) => Promise<string>): Promise<ChatView> {
  const s = await load();
  const p = s.pending.find((x) => x.id === id);
  if (!p) return toView(s);
  let result: BetaToolResultBlockParam;
  if (!approve) result = { type: "tool_result", tool_use_id: id, content: "The owner pressed Cancel. Nothing was changed." };
  else {
    try {
      result = { type: "tool_result", tool_use_id: id, content: await execute(p) };
    } catch (err) {
      result = { type: "tool_result", tool_use_id: id, is_error: true, content: err instanceof Error ? err.message : "Failed." };
    }
  }
  s.pending = s.pending.filter((x) => x.id !== id);
  s.prepared.push(result);
  if (!s.pending.length) {
    // Send results in the same order the model asked for them.
    const last = s.messages[s.messages.length - 1];
    const order = Array.isArray(last?.content) ? last.content.flatMap((b) => (b.type === "tool_use" ? [b.id] : [])) : [];
    const results = [...s.prepared].sort((a, b) => order.indexOf(a.tool_use_id) - order.indexOf(b.tool_use_id));
    s.prepared = [];
    s.messages.push({ role: "user", content: results });
    try {
      await advance(s);
    } catch (err) {
      s.notice = friendly(err);
    }
  }
  await save(s);
  return toView(s);
}

/* ------------------------------------------------------------------ shared tool handling */

type Call = { id: string; name: string; input: Record<string, unknown> | null };
type CallResult = { id: string; content: string; isError?: boolean };

/** Run read tools now; check write tools and hold them for the owner's Confirm. */
async function handleCalls(calls: Call[]): Promise<{ results: CallResult[]; pending: Pending[] }> {
  const results: CallResult[] = [];
  const pending: Pending[] = [];
  for (const c of calls) {
    if (!c.input) {
      results.push({ id: c.id, isError: true, content: "The tool input was not valid JSON. Try again." });
      continue;
    }
    if ((READ_TOOLS as readonly string[]).includes(c.name)) {
      try {
        results.push({ id: c.id, content: JSON.stringify(await runRead(c.name, c.input)) });
      } catch (err) {
        results.push({ id: c.id, isError: true, content: err instanceof Error ? err.message : "Failed." });
      }
    } else if ((WRITE_TOOLS as readonly string[]).includes(c.name)) {
      const prep = await prepareWrite(c.name as WriteTool, c.input).catch((e: unknown) => ({ error: e instanceof Error ? e.message : "Failed." }));
      if ("error" in prep) results.push({ id: c.id, isError: true, content: prep.error });
      else pending.push({ id: c.id, name: c.name as WriteTool, input: c.input, summary: prep.summary });
    } else {
      results.push({ id: c.id, isError: true, content: "Unknown tool." });
    }
  }
  return { results, pending };
}

/* ------------------------------------------------------------------ Groq engine (OpenAI-compatible API) */

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const groqModel = () => process.env.GROQ_MODEL || "openai/gpt-oss-120b";

type GToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
type GMsg =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; tool_calls?: GToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };
type GTool = Extract<GMsg, { role: "tool" }>;
type GStored = { messages: GMsg[]; pending: Pending[]; prepared: GTool[]; notice?: string; updatedAt: string };

const GROQ_TOOLS = TOOLS.map((t) => ({ type: "function" as const, function: { name: t.name, description: t.description, parameters: t.input_schema } }));

class GroqError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

async function loadG(): Promise<GStored> {
  const raw = (await ref().get()).data()?.json as string | undefined;
  try {
    if (raw) return JSON.parse(raw) as GStored;
  } catch {}
  return { messages: [], pending: [], prepared: [], updatedAt: "" };
}

async function saveG(s: GStored): Promise<void> {
  s.updatedAt = new Date().toISOString();
  const json = JSON.stringify(s);
  if (json.length > MAX_STORED) throw new Error("This chat is too long now. Press “New chat” to start again.");
  await ref().set({ json });
}

function toViewG(s: GStored): ChatView {
  const lines: ChatLine[] = [];
  for (const m of s.messages) {
    if (m.role === "user" && m.content.trim()) lines.push({ role: "user", text: m.content.trim(), used: [] });
    if (m.role === "assistant") {
      const text = (m.content || "").trim();
      const used = (m.tool_calls ?? []).map((c) => TOOL_LABEL[c.function.name] ?? c.function.name);
      if (!text && !used.length) continue;
      const last = lines[lines.length - 1];
      if (last?.role === "assistant") {
        last.text = [last.text, text].filter(Boolean).join("\n\n");
        last.used.push(...used);
      } else lines.push({ role: "assistant", text, used });
    }
  }
  for (const l of lines) l.used = [...new Set(l.used)];
  return { lines, pending: s.pending, notice: s.notice };
}

async function groqChat(messages: GMsg[]): Promise<{ finish_reason: string; message: { content?: string | null; tool_calls?: GToolCall[] } }> {
  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.GROQ_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: groqModel(),
      messages: [{ role: "system", content: `${systemPrompt()}\nToday is ${today()} (India). Always call a tool to look things up before answering.` }, ...messages],
      tools: GROQ_TOOLS,
      tool_choice: "auto",
      temperature: 0.2,
      max_completion_tokens: 4000,
    }),
    signal: AbortSignal.timeout(90_000),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: string }; choices?: { finish_reason: string; message: { content?: string | null; tool_calls?: GToolCall[] } }[] };
  if (!res.ok || !body.choices?.[0]) throw new GroqError(res.status, body.error?.message ?? `HTTP ${res.status}`, body.error?.code);
  return body.choices[0];
}

async function advanceG(s: GStored): Promise<void> {
  s.notice = undefined;
  let retried = false;
  for (let step = 0; step < MAX_STEPS; step++) {
    let choice;
    try {
      choice = await groqChat(s.messages);
    } catch (err) {
      // The model sometimes writes a broken tool call; one quiet retry usually fixes it.
      if (err instanceof GroqError && err.code === "tool_use_failed" && !retried) {
        retried = true;
        step--;
        continue;
      }
      throw err;
    }
    if (choice.finish_reason === "length") {
      s.notice = "The answer was too long and got cut off. Try asking for less at once.";
      return;
    }
    const calls = (choice.message.tool_calls ?? []).map((c) => ({ id: c.id, type: "function" as const, function: { name: c.function.name, arguments: c.function.arguments || "{}" } }));
    s.messages.push({ role: "assistant", content: choice.message.content ?? "", ...(calls.length ? { tool_calls: calls } : {}) });
    if (!calls.length) return;
    const parsed: Call[] = calls.map((c) => {
      try {
        const v = JSON.parse(c.function.arguments);
        return { id: c.id, name: c.function.name, input: v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {} };
      } catch {
        return { id: c.id, name: c.function.name, input: null };
      }
    });
    const { results, pending } = await handleCalls(parsed);
    const toolMsgs: GTool[] = results.map((r) => ({ role: "tool", tool_call_id: r.id, content: r.isError ? `Error: ${r.content}` : r.content }));
    if (pending.length) {
      s.pending = pending;
      s.prepared = toolMsgs;
      return;
    }
    s.messages.push(...toolMsgs);
  }
  s.notice = "Bro took too many steps. Try a simpler question.";
}

function friendlyG(err: unknown): string {
  if (err instanceof GroqError) {
    if (err.status === 401) return "Bro's Groq key was refused. Check GROQ_API_KEY in .env.local and restart.";
    if (err.status === 429) return "Groq's free limit is reached for now. Wait a minute and try again.";
    if (err.code === "tool_use_failed") return "Bro got muddled looking that up. Try asking in other words.";
    return `Groq said: ${err.message}`;
  }
  if (err instanceof Error && err.name === "TimeoutError") return "Groq took too long to answer. Try again.";
  return err instanceof Error ? err.message : "Something went wrong.";
}

/** Results go back in the order the model asked for them. */
function orderedG(s: GStored, extra: GTool[]): GTool[] {
  const last = [...s.messages].reverse().find((m) => m.role === "assistant") as Extract<GMsg, { role: "assistant" }> | undefined;
  const order = (last?.tool_calls ?? []).map((c) => c.id);
  return [...s.prepared, ...extra].sort((a, b) => order.indexOf(a.tool_call_id) - order.indexOf(b.tool_call_id));
}

async function sendMessageG(text: string): Promise<ChatView> {
  const s = await loadG();
  const words = text.trim().slice(0, 4000);
  if (!words) return toViewG(s);
  if (s.pending.length || s.prepared.length) {
    const declined: GTool[] = s.pending.map((p) => ({ role: "tool", tool_call_id: p.id, content: "The owner did not confirm this and wrote a new message instead. Nothing was changed." }));
    s.messages.push(...orderedG(s, declined));
  }
  s.pending = [];
  s.prepared = [];
  s.messages.push({ role: "user", content: words });
  try {
    await advanceG(s);
  } catch (err) {
    s.notice = friendlyG(err);
  }
  await saveG(s);
  return toViewG(s);
}

async function decideG(id: string, approve: boolean, execute: (p: Pending) => Promise<string>): Promise<ChatView> {
  const s = await loadG();
  const p = s.pending.find((x) => x.id === id);
  if (!p) return toViewG(s);
  let content: string;
  if (!approve) content = "The owner pressed Cancel. Nothing was changed.";
  else {
    try {
      content = await execute(p);
    } catch (err) {
      content = `Error: ${err instanceof Error ? err.message : "Failed."}`;
    }
  }
  s.pending = s.pending.filter((x) => x.id !== id);
  s.prepared.push({ role: "tool", tool_call_id: id, content });
  if (!s.pending.length) {
    s.messages.push(...orderedG(s, []));
    s.prepared = [];
    try {
      await advanceG(s);
    } catch (err) {
      s.notice = friendlyG(err);
    }
  }
  await saveG(s);
  return toViewG(s);
}

/* ------------------------------------------------------------------ entry points */

export async function currentView(): Promise<ChatView> {
  return assistantEngine() === "groq" ? toViewG(await loadG()) : currentViewClaude();
}

export async function sendMessage(text: string): Promise<ChatView> {
  return assistantEngine() === "groq" ? sendMessageG(text) : sendMessageClaude(text);
}

export async function decide(id: string, approve: boolean, execute: (p: Pending) => Promise<string>): Promise<ChatView> {
  return assistantEngine() === "groq" ? decideG(id, approve, execute) : decideClaude(id, approve, execute);
}
