import Link from "next/link";
import Navigation from "@/components/site/Navigation";
import Footer from "@/components/site/Footer";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <Navigation />
      <main id="main" className="flex flex-1 items-center justify-center px-6 py-24">
        <div className="max-w-xl text-center">
          <p className="font-serif text-8xl font-semibold text-sage">404</p>
          <h1 className="mt-4 font-serif text-4xl font-semibold text-brand-ink md:text-5xl">This room seems to be empty</h1>
          <p className="mt-4 text-gray-600">The page you&apos;re looking for doesn&apos;t exist or has moved. Let&apos;s get you back somewhere cosy.</p>
          <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link href="/" className="rounded-full bg-brand-dark px-6 py-3 font-medium text-white hover:bg-brand">
              Back to home
            </Link>
            <Link href="/locations" className="rounded-full border border-gray-300 px-6 py-3 font-medium text-brand-ink hover:bg-white">
              Browse our stays
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
