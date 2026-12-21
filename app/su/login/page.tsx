import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { isSu } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Owner login", robots: { index: false, follow: false } };

export default async function LoginPage() {
  if (await isSu()) redirect("/su");
  return (
    <main className="su-root grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <Image src="/hero/retro-den-v2.jpg" alt="" fill priority sizes="50vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/10" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2c9ae]">Dehradun</p>
          <p className="mt-2 font-serif text-5xl font-semibold leading-tight">Thoughtfully designed stays.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center gap-3 text-center">
            <Image src="/brand/aeraliving-logo.jpeg" alt="" width={56} height={56} className="h-14 w-14 rounded-full object-cover ring-1 ring-stone-200" />
            <p className="su-eyebrow">Owner dashboard</p>
            <h1 className="font-serif text-5xl font-semibold text-stone-900">AeraLiving</h1>
            <p className="text-sm text-stone-500">Sign in to manage your stays.</p>
          </div>
          <div className="card p-6">
            <LoginForm />
          </div>
        </div>
      </div>
    </main>
  );
}
