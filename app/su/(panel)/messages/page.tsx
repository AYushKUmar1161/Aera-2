import { requireSu } from "@/lib/auth";
import { AUTO_KINDS, getAutomation, listMessages } from "@/lib/automation";
import { emailConfigured, whatsappConfigured } from "@/lib/messaging";
import { razorpayConfigured, razorpayTestMode } from "@/lib/razorpay";
import { Badge, DbError, Empty, PageHeader, Section } from "@/components/su/ui";
import { AutomationForm, RunNowButton } from "./MessagesClient";

export const dynamic = "force-dynamic";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function Status({ on, label, keys }: { on: boolean; label: string; keys: string }) {
  return (
    <li className="flex items-start justify-between gap-3 py-2.5">
      <div>
        <p className="text-sm font-medium text-stone-900">{label}</p>
        {!on && <p className="text-xs text-stone-500">Add {keys} to .env.local and restart.</p>}
      </div>
      <Badge tone={on ? "green" : "gray"}>{on ? "Set up" : "Not set up"}</Badge>
    </li>
  );
}

export default async function MessagesPage() {
  await requireSu("owner");
  const email = emailConfigured();
  const whatsapp = whatsappConfigured();
  try {
    const [settings, log] = await Promise.all([getAutomation(), listMessages()]);
    return (
      <>
        <PageHeader title="Automatic messages" subtitle="Confirmation, day-before reminder and thank-you, sent by email and WhatsApp without you pressing Send.">
          {settings.enabled && <RunNowButton />}
        </PageHeader>
        <div className="grid gap-5 lg:grid-cols-3">
          <Section title="Connections" className="min-w-0">
            <ul className="divide-y divide-stone-100">
              <Status on={email} label="Email (Resend)" keys="RESEND_API_KEY and MAIL_FROM" />
              <Status on={whatsapp} label="WhatsApp Cloud API" keys="WHATSAPP_TOKEN and WHATSAPP_PHONE_ID" />
              <Status on={razorpayConfigured()} label={`Razorpay payment links${razorpayConfigured() && razorpayTestMode() ? " (test mode)" : ""}`} keys="RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET" />
            </ul>
            <p className="mt-3 text-xs text-stone-500">WhatsApp needs three message templates approved by Meta: aera_confirmation, aera_reminder and aera_thanks. Emails use your texts from Settings → Message templates.</p>
          </Section>
          <Section title="What gets sent" className="min-w-0 lg:col-span-2">
            <AutomationForm enabled={settings.enabled} kinds={settings.kinds} kindList={AUTO_KINDS} canEnable={email || whatsapp} />
            <p className="mt-3 text-xs text-stone-500">Each message goes once per stay and channel. Only stays booked (or ending) after you switch this on get one, so nothing old is sent. Messages go out when the dashboard is opened, at most every 15 minutes, or with &quot;Send due messages now&quot;.</p>
          </Section>
        </div>
        <Section title="Sent messages" className="mt-5">
          {log.length ? (
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead><tr className="border-b border-stone-100 text-left text-xs text-stone-400"><th className="px-5 py-2 font-medium">When</th><th className="py-2 font-medium">Guest</th><th className="py-2 font-medium">Message</th><th className="py-2 font-medium">By</th><th className="px-5 py-2 font-medium">Result</th></tr></thead>
                <tbody>
                  {log.map((m) => (
                    <tr key={m.id} className="border-b border-stone-50">
                      <td className="px-5 py-2.5 text-stone-600">{when(m.at)}</td>
                      <td className="py-2.5 text-stone-900">{m.guestName}</td>
                      <td className="py-2.5 text-stone-600">{AUTO_KINDS.find((k) => k.key === m.kind)?.label ?? m.kind}</td>
                      <td className="py-2.5 text-stone-600">{m.channel === "email" ? "Email" : "WhatsApp"}</td>
                      <td className="px-5 py-2.5">{m.status === "sent" ? <Badge tone="green">Sent</Badge> : m.status === "failed" ? <span title={m.error}><Badge tone="red">Failed</Badge> <span className="text-xs text-stone-500">{m.error}</span></span> : <Badge tone="gray">Sending</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>No automatic messages yet.</Empty>
          )}
        </Section>
      </>
    );
  } catch (err) {
    return (
      <>
        <PageHeader title="Automatic messages" />
        <DbError error={err} />
      </>
    );
  }
}
