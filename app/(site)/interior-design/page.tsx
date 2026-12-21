import type { Metadata } from "next";
import Link from "next/link";
import { DesignPhilosophy, InteriorCollage, Services, Transformations } from "@/components/site/DesignSections";
import StartProject from "@/components/site/StartProject";

export const metadata: Metadata = {
  title: "Interior Design",
  description: "Nature-inspired interior design, styling and staging by AeraLiving, Dehradun. See our before-and-after transformations.",
};

export default function InteriorDesignPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-6 pb-20 pt-14 md:pt-24">
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-2 lg:gap-20">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.3em] text-sage">Interior design studio</p>
            <h1 className="mt-4 font-serif text-5xl font-semibold leading-tight text-brand-ink lg:text-6xl">The AeraLiving Effect</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-600">
              Our design team brings your vision to life through refined interiors that balance comfort, character and timeless design. Every space is crafted with attention to detail, honest materials and a clear sense of atmosphere, from the first sketch to the final styling touch.
            </p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <Link href="#start-project" className="rounded-full bg-brand-ink px-6 py-3 text-center font-medium text-white hover:bg-brand-dark">
                Start Your Project
              </Link>
              <Link href="#transformations" className="rounded-full border border-gray-300 px-6 py-3 text-center font-medium text-brand-ink hover:bg-white">
                View Portfolio
              </Link>
            </div>
          </div>
          <InteriorCollage priority />
        </div>
      </section>
      <DesignPhilosophy />
      <Transformations />
      <Services tone="white" />
      <StartProject />
    </>
  );
}
