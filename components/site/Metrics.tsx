import Image from "next/image";
import { LOCATION_LISTINGS } from "@/content/siteContent";

const ITEMS = [
  { icon: "/icons/properties.png", value: String(LOCATION_LISTINGS.length), label: "Premium Properties" },
  { icon: "/icons/guests.png", value: "50+", label: "Happy Guests" },
  { icon: "/icons/locations.png", value: "Dehradun", label: "Location" },
  { icon: "/icons/rating.png", value: "4.77", label: "Airbnb Rating" },
];

export default function Metrics() {
  return (
    <section aria-label="AeraLiving at a glance" className="border-b border-black/5 bg-white">
      <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-6 py-12 text-center md:grid-cols-4 md:py-14">
        {ITEMS.map((item) => (
          <div key={item.label} className="flex flex-col items-center">
            <span className="order-1 mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft">
              <Image src={item.icon} alt="" width={30} height={30} />
            </span>
            <dt className="order-3 mt-1.5 text-[11px] uppercase tracking-[0.22em] text-gray-500">{item.label}</dt>
            <dd className="order-2 font-serif text-3xl font-semibold tracking-tight text-brand-ink md:text-[34px]">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
