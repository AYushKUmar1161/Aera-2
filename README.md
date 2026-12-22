# AeraLiving (rebuild)

A fresh build of the AeraLiving website and owner dashboard, written from scratch with
Next.js, TypeScript, Tailwind and Firestore. The original AeraLiving site was only used as a
reference for the look, the text and the photos.

## First-time setup (after cloning)

1. Install [Node.js 20+](https://nodejs.org), Java 21+ and the Firebase CLI: `npm install -g firebase-tools`.
2. `npm install`
3. Copy `.env.example` to `.env.local` and change `SU_PASSWORD` and `SU_SESSION_SECRET`.
   `.env.local` holds your passwords and keys and is never committed.

## Run it

Double-click **`Start AeraLiving.cmd`**. It starts the local database, builds the site
the first time, starts it, and opens:

- Website: http://localhost:3000
- Owner dashboard: http://localhost:3000/su/login (password: `SU_PASSWORD` in `.env.local`)
- Database viewer: http://localhost:4000

To stop: press Ctrl+C in the **database** window first (that saves the data into
`local-db/data`), then close the website window.

For development with live reload instead: start `local-db\start-database.cmd`, then `npm run dev`.
After changing code, run `npm run build` again before `npm run start`.

## What is in it

**Website** (`app/(site)`): home, about, locations, a page per property with a booking
request form that only offers free dates, interior design, FAQ, guest reviews, terms.

**Dashboard** (`app/su`), everything read from and saved to the database:

Look: warm boutique, matching the website (linen background, cream cards, forest green,
clay accent, serif headings). A top bar holds Today, Calendar and Requests, menus for Money,
Operations and Guests, a requests bell, a light/dark switch (remembered in a cookie) and a
person menu (Settings, Staff logins, Automatic messages, Recent activity, Trash, Logout). On a phone the menu button opens
every page. The theme lives in `app/globals.css` ("warm boutique theme") and
`components/su/client.tsx` (navigation). The previous design is backed up in
`../aera-rebuild-backups/design-b-2026-12-21`.

| Page | What it does |
|---|---|
| Dashboard (Today) | Greeting, a photo card per property (who is there today, room status), "Needs attention" (reminders due plus automatic ones), today strip (check-ins, check-outs, staying, rooms to clean, open repairs, new requests); for the owner also bookings, income, expenses and profit for a period, occupancy, 6-month trend, money to collect and recent activity |
| Calendar | Opens on the by-property timeline (month grid too); drag a booking to move it (also to another property) or drag its end to change check-out, after a confirm and the clash check; add, edit, cancel bookings; check-in with guest ID; guest check-in link; payments and Razorpay links; WhatsApp messages; repeat/blacklist tags; block dates |
| Requests | Website booking requests with blacklist, notes and past-stay tags; accept or decline |
| Revenue | Revenue, collected, due, average nightly rate, occupancy; by month, property and channel; other income |
| Expenses | Add, filter and delete expenses; by category and property; receipts |
| Invoices | From a booking or blank, GST split, print / save as PDF, mark sent / paid |
| Reports | Profit per property (plus shared costs), where bookings come from, ADR and RevPAR, how far ahead guests book, cancellation rate, GST by month (CGST/SGST), money received by method, CSV downloads for an accountant |
| Owner statements | One printable page per property per month: stays, other income, expenses, profit |
| Upload | Photo or PDF of a bill, shrunk in the browser and saved with the expense |
| Housekeeping | Per day: who leaves, who arrives, same-day turnovers; status (needs cleaning → checked and ready) and a note per room; next 7 days of check-outs |
| Maintenance | Repair jobs per property with priority; marking one fixed with a cost adds a "Repairs & maintenance" expense |
| Reminders | To-dos with a due date, a property and who they are for (anyone, owner, manager, housekeeping); plus reminders worked out for you: Form C to file, deposits to return, supplies running low |
| Supplies | Stock per property and store room with + / − buttons and a "warn me at" level; "Add usual items" fills a standard list |
| Users | Guests grouped by phone/email; notes, blacklist with reason, repeat-guest tag; filter by each |
| Guest register | Everyone who stayed with ID details, for police verification (print or spreadsheet); Form C helper for foreign guests with copy buttons for the FRRO form and the application number |
| Reviews | Publish or hide reviews sent from the website |
| Settings | Business details; password change; backups; WhatsApp message texts; per property: price, weekend price, special dates, long-stay discounts, show/hide, Airbnb and Booking.com calendar import, and this property's own calendar link to give them |
| Staff logins | Logins for a manager or housekeeping; edit, new password, turn off, remove |
| Automatic messages | Confirmation, day-before reminder and thank-you by email and WhatsApp, with a log; off until set up (below) |
| Recent activity | Every change, by day, with who did it, filterable |
| Trash | Deleted items stay 30 days; restore or delete for good |

**Payments.** Each booking keeps a list of entries: payment, refund, security deposit taken,
deposit returned. "Paid" is payments minus refunds; deposits are shown apart and are never income.

**Prices.** Friday and Saturday nights use the weekend price; special dates override it; the
biggest long-stay discount the stay qualifies for comes off the total. The website, the request
quote and the "New booking" form all use the same rules (`lib/pricing.ts`).

**Bro (chat assistant).** For the owner, a round button with the AeraLiving logo sits at the bottom
right of every dashboard page. It opens a chat with "Bro", who answers
questions about bookings, free dates and money, and can add bookings, blocks, payments and expenses,
each only after you press Confirm. Bro can't delete anything or message guests. Bro runs on Groq
(model `openai/gpt-oss-120b`) when `GROQ_API_KEY` is set, otherwise on Claude (`claude-opus-5-5`).
The header shows which one. Off until one of them is set up (below).

**WhatsApp.** The buttons open WhatsApp with the text filled in; nothing is sent until you press Send.
Automatic messages (below) are the only thing that sends by itself, and only once you switch them on.

**Staff and roles.** The owner signs in with the password; staff tap "Staff" on the login page and use
their username. Owner: everything. Manager: Today (without money), Calendar, Requests, Guests,
Housekeeping, Maintenance, Reminders, Supplies. Housekeeping: Housekeeping, Maintenance, Reminders,
Supplies. Every page and server action checks the role; turning a login off or giving it a new
password signs that person out at once.

**Guest check-in link.** "Check-in link" on a booking makes a private link (and a WhatsApp text) where
the guest fills in their ID, address and, if foreign, passport and visa details. It works until the
stay ends. Guests can only reach it once the site is online and `NEXT_PUBLIC_SITE_URL` is set.

**Calendar links.** Each property has a private address (`/api/ical/<property>?key=…`, in Settings)
that Airbnb and Booking.com can import; it lists booked and blocked dates as "Not available", never
guest names, and leaves out dates imported from them. It also needs the site online.

**Deletes and undo.** Deleting moves the item to the Trash. A toast offers Undo straight away.

**Backups.** Opening the dashboard writes `backups/aera-backup-YYYY-MM-DD.json` once a day
(newest 30 kept; the folder is git-ignored). Settings → Backups has "Back up now" and a download.
Copy the folder somewhere safe now and then.

**Password.** Settings → Password stores a new password (hashed) in the database and signs out
other devices. Forgot it? Add `SU_PASSWORD_RESET=1` to `.env.local`, restart, sign in with
`SU_PASSWORD`, set a new password, then remove the line.

There are no built-in sample numbers: an empty database shows zeros.

## How numbers are counted

- A stay from check-in to check-out uses the nights from check-in up to the night before check-out.
- Money (revenue, collected, due) is counted in the period the guests **check in**.
- Occupancy counts each booked night where it falls, against active properties × days.
- Cancelled bookings are kept for the record but left out of every total and free their dates.

## Live site

https://aeraliving.vercel.app (Vercel project `aeraliving`, Firebase project `aeraliving-stays`, both in Mumbai).
To add the secret settings: download a Firebase key into Downloads, double-click `Make online settings.cmd`,
import `aeraliving-online.env` in Vercel (Production only), redeploy, then delete both files.

## Put it online

The site needs a Node.js server and a database, so it can't run on GitHub Pages. The simplest
setup is **Vercel** (hosting) plus **Firebase Firestore** (database, has a free tier). Vercel's free
Hobby plan is for personal, non-commercial sites only, so a business site needs its paid Pro plan:

1. **Database.** In the [Firebase console](https://console.firebase.google.com) create a project,
   add a Firestore database (region `asia-south1` for India), then under Project settings →
   Service accounts → *Generate new private key*. Keep that file private. Lock the database so
   only the website's server can reach it: `cd firebase`, then
   `firebase deploy --only firestore:rules --project YOUR_PROJECT_ID`.
2. **Hosting.** At [vercel.com](https://vercel.com) choose *Add New → Project*, import this GitHub
   repository and keep the detected Next.js settings.
3. **Settings.** In Vercel → Project → Settings → Environment Variables add, from `.env.example`:
   `SU_PASSWORD`, `SU_SESSION_SECRET`, `NEXT_PUBLIC_SITE_URL` (your Vercel or own address),
   `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` (from the key file),
   plus any optional keys you use (`GROQ_API_KEY`, Razorpay, …).
   Do **not** add `FIRESTORE_EMULATOR_HOST` or `LOCAL_HTTP` online.
4. Deploy. Every push to `main` then redeploys automatically, and the *Build* check on GitHub
   shows whether the code still compiles.
5. Optional: add your own domain in Vercel → Domains, then update `NEXT_PUBLIC_SITE_URL`.

Local data in `local-db/data` is not uploaded; an online site starts with an empty database.
Automatic backup files only work on your own computer: online, use Settings → *Download a copy* regularly.

## Settings (`.env.local`, never committed)

| Name | Meaning |
|---|---|
| `SU_PASSWORD` | Dashboard password |
| `SU_SESSION_SECRET` | Signs the login cookie (changing it signs everyone out) |
| `FIREBASE_PROJECT_ID` | `demo-aera-rebuild` locally |
| `FIRESTORE_EMULATOR_HOST` | `127.0.0.1:8080` to use the local database |
| `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Only for a real Firebase project (remove the emulator line then) |
| `LOCAL_HTTP` | `1` lets the login cookie work on plain http://localhost; remove it when hosted on https |
| `NEXT_PUBLIC_WHATSAPP` | WhatsApp number shown on the website |
| `SU_PASSWORD_RESET` | `1` ignores a password set in Settings, so `SU_PASSWORD` works again |
| `NEXT_PUBLIC_SITE_URL` | The site's public address once online (for guest check-in links, calendar links and review links) |

Optional, each feature stays off until its keys are set (restart after adding them):

| Name | Turns on |
|---|---|
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Payment links in a booking's Payments window. Start with test keys (`rzp_test_…`) |
| `RAZORPAY_WEBHOOK_SECRET` | `/api/razorpay/webhook` (event `payment_link.paid`) so payments are recorded without pressing "Check status" |
| `RESEND_API_KEY`, `MAIL_FROM` | Automatic emails (Resend; `MAIL_FROM` must use a domain verified there) |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TEMPLATE_LANG` | Automatic WhatsApp (Meta Cloud API). Needs approved Utility templates `aera_confirmation`, `aera_reminder`, `aera_thanks` with body placeholders {{1}} first name, {{2}} property, {{3}} check-in, {{4}} check-out |
| `GROQ_API_KEY` | Bro, the chat assistant, on Groq (used first when set). `GROQ_MODEL` changes the model (default `openai/gpt-oss-120b`). Questions and the booking details Bro looks up are sent to Groq |
| `ANTHROPIC_API_KEY` | Bro on Claude instead, when no Groq key is set. Or, instead of a key, sign in once with Anthropic's CLI: `ant auth login` (Claude Console account; usage is billed there). Model: `claude-opus-5-5` |

## Code map

- `lib/data.ts`: every database read and write, with validation and the double-booking check (in a transaction)
- `lib/stats.ts`: totals, occupancy and monthly series
- `lib/auth.ts`, `lib/access.ts`: owner and staff login with a signed, http-only cookie; roles and what each may open
- `lib/checkin.ts`, `lib/register.ts`: guest ID details, guest register and Form C fields
- `lib/reminders.ts`: reminders due, plus the automatic ones
- `lib/feeds.ts`, `lib/ical.ts`: calendar export and import
- `lib/razorpay.ts`, `lib/messaging.ts`, `lib/automation.ts`: payment links, email/WhatsApp sending, automatic messages
- `lib/assistant.ts`, `app/su/assistant-actions.ts`, `components/su/BroChat.tsx`: Bro's loop, tools, confirm step and chat window
- `lib/pricing.ts`, `lib/ledger.ts`, `lib/whatsapp.ts`, `lib/reports.ts`, `lib/backup.ts`: price rules, payment ledger, message texts, reports/CSV, daily backups
- `app/su/actions.ts`: the dashboard's server actions (each checks the login first)
- `app/api/*`: public endpoints used by the website (availability, booking requests, reviews), calendar feeds, the Razorpay webhook, and signed-in downloads (receipt, backup, CSV reports)
- `app/checkin/[token]`: the guest's own check-in page
- `content/siteContent.ts`: property descriptions, photos, amenities and FAQs (copied from the original)
