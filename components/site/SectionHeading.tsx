export default function SectionHeading({
  eyebrow,
  title,
  intro,
  align = "center",
  as: Tag = "h2",
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  align?: "center" | "left";
  as?: "h1" | "h2";
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow && <p className="text-xs font-medium uppercase tracking-[0.3em] text-sage">{eyebrow}</p>}
      <Tag className={`${eyebrow ? "mt-3" : ""} font-serif text-4xl font-semibold leading-tight text-brand-ink md:text-5xl`}>{title}</Tag>
      {intro && <p className="mt-4 text-base leading-relaxed text-gray-600 md:text-lg">{intro}</p>}
    </div>
  );
}
