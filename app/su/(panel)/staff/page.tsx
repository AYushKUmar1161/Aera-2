import { requireSu } from "@/lib/auth";
import { listStaff } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { DbError, Empty, PageHeader, Section } from "@/components/su/ui";
import { ROLES } from "@/lib/types";
import { AddStaffButton, StaffRow } from "./StaffClient";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  await requireSu("owner");
  try {
    const staff = await listStaff();
    return (
      <>
        <PageHeader title="Staff logins" subtitle="Give a manager or cleaner their own login. They only see the pages their role needs.">
          <AddStaffButton />
        </PageHeader>
        <div className="grid gap-5 lg:grid-cols-3">
          <Section title="Accounts" className="min-w-0 lg:col-span-2">
            {staff.length ? (
              <ul className="divide-y divide-stone-100">
                {staff.map((m) => (
                  <StaffRow
                    key={m.id}
                    member={{ id: m.id, name: m.name, username: m.username, role: m.role, active: m.active, lastLogin: m.lastLoginAt ? fmtDateTime(m.lastLoginAt) : "never" }}
                  />
                ))}
              </ul>
            ) : (
              <Empty>No staff logins yet. Only you can sign in.</Empty>
            )}
          </Section>
          <Section title="What each role sees" className="min-w-0">
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="font-medium text-stone-900">Owner (you)</dt>
                <dd className="mt-0.5 text-stone-500">Everything, including money, reports, settings, staff logins and the trash.</dd>
              </div>
              {ROLES.map((r) => (
                <div key={r.key}>
                  <dt className="font-medium text-stone-900">{r.label}</dt>
                  <dd className="mt-0.5 text-stone-500">{r.hint}</dd>
                </div>
              ))}
              <p className="rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-500">Staff sign in on the same login page: tap Staff, then type their username and password. Every change they make shows their name in Recent activity.</p>
            </dl>
          </Section>
        </div>
      </>
    );
  } catch (err) {
    return (
      <>
        <PageHeader title="Staff logins" />
        <DbError error={err} />
      </>
    );
  }
}
