import Image from "next/image";
import Link from "next/link";

export default function Hero() {
  return (
    <section className="relative isolate flex min-h-[560px] w-full items-center justify-center overflow-hidden h-[calc(100svh-4rem)] md:h-[calc(100svh-5rem)] max-h-[900px]">
      <Image src="/hero/retro-den-v2.jpg" alt="Living room at The Retro Den, an AeraLiving stay" fill priority sizes="100vw" className="-z-10 object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/60 via-black/40 to-black/60" />
      <div className="max-w-3xl px-6 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.35em] text-white/80">Curated stays · Dehradun</p>
        <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] tracking-[-0.02em] text-white md:text-7xl">
          Elevated Living,
          <br />
          Curated Experiences
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-white/90 md:text-lg">
          Discover thoughtfully designed homes in the foothills of the Himalayas. Where comfort meets character, and every stay feels like your own.
        </p>
        <div className="mt-10 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center sm:gap-4">
          <Link href="/locations" className="rounded-full bg-white px-7 py-3.5 text-sm font-medium tracking-wide text-brand-ink transition hover:bg-white/90 sm:text-base">
            Explore Stays
          </Link>
          <Link href="/interior-design" className="rounded-full border border-white/70 px-7 py-3.5 text-sm font-medium tracking-wide text-white transition hover:bg-white/10 sm:text-base">
            Partner With Us
          </Link>
        </div>
      </div>
    </section>
  );
}
