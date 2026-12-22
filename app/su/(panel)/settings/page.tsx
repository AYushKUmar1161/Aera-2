import { Download } from "lucide-react";
import { passwordSource, requireSu } from "@/lib/auth";
import { feedUrl, isLocalUrl, siteUrl } from "@/lib/feeds";
import { BACKUP_DIR, backupsOnDisk, listBackups } from "@/lib/backup";
import { getBusiness, getProperties, getTemplates } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { DbError, PageHeader, Section } from "@/components/su/ui";
import { BackupNow, BusinessForm, PasswordForm, PropertyCard, TemplatesForm } from "./SettingsForms";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireSu("owner");
  try {
    const [business, properties, templates, backups, pw] = await Promise.all([getBusiness(), getProperties(), getTemplates(), listBackups(), passwordSource()]);
    return (
      <>
        <PageHeader title="Settings" subtitle="Business details, prices, messages, password and backups." />
        <div className="grid gap-4 xl:grid-cols-2">
          <Section title="Business details" className="xl:row-span-2">
            <p className="mb-4 text-xs text-stone-500">Printed on invoices and used in WhatsApp messages.</p>
            <BusinessForm initial={business} />
          </Section>
          <Section title="Password">
            <PasswordForm source={pw.source} changedAt={pw.changedAt} />
          </Section>
          <Section title="Backups">
            <p className="mb-3 text-sm text-stone-600">
              {backupsOnDisk ? (
                <>A backup file is saved automatically once a day when you open the dashboard. The newest 30 are kept in <code className="rounded bg-stone-100 px-1 text-xs">{BACKUP_DIR}</code>. Copy that folder somewhere safe now and then.</>
              ) : (
                <>Automatic backup files are off on this host because it has no permanent disk. Download a copy every week and keep it somewhere safe.</>
              )}
            </p>
            <div className="flex flex-wrap items-start gap-2">
              {backupsOnDisk && <BackupNow />}
              <a href="/api/su/export" className="btn-ghost"><Download className="h-4 w-4" aria-hidden /> Download a copy</a>
            </div>
            {backups.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-stone-500">
                {backups.slice(0, 5).map((b) => <li key={b.name}>{b.name} · {Math.max(1, Math.round(b.size / 1024))} KB · {fmtDateTime(b.at)}</li>)}
                {backups.length > 5 && <li>…and {backups.length - 5} older</li>}
              </ul>
            )}
          </Section>
        </div>

        <Section title="WhatsApp messages" className="mt-4">
          <TemplatesForm initial={templates} />
        </Section>

        <h2 className="mb-3 mt-8 font-serif text-2xl font-semibold text-stone-900">Properties</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {properties.map((p) => (
            <PropertyCard key={p.slug} p={p} feed={feedUrl(p.slug)} feedIsLocal={isLocalUrl(siteUrl())} />
          ))}
        </div>
      </>
    );
  } catch (err) {
    return (<><PageHeader title="Settings" /><DbError error={err} /></>);
  }
}
