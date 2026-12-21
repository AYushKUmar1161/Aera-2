"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Grid3X3, X } from "lucide-react";
import type { PropertyPhotoSection } from "@/content/siteContent";

type Photo = { src: string; section: string };

export default function PhotoGallery({ name, collage, sections }: { name: string; collage: string[]; sections: PropertyPhotoSection[] }) {
  const sectionPhotos: Photo[] = sections.flatMap((s) => s.images.map((src) => ({ src, section: s.title })));
  const extra: Photo[] = collage.filter((src) => !sectionPhotos.some((p) => p.src === src)).map((src) => ({ src, section: "Highlights" }));
  const all: Photo[] = [...extra, ...sectionPhotos];
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const galleryClose = useRef<HTMLButtonElement>(null);
  const lightboxClose = useRef<HTMLButtonElement>(null);

  const openGallery = (e: React.MouseEvent<HTMLElement>) => {
    opener.current = e.currentTarget;
    setGalleryOpen(true);
  };
  const openPhoto = (src: string, e?: React.MouseEvent<HTMLElement>) => {
    if (e && !galleryOpen) opener.current = e.currentTarget;
    const i = all.findIndex((p) => p.src === src);
    setLightbox(i >= 0 ? i : 0);
  };

  const closeLightbox = useCallback(() => {
    setLightbox(null);
    if (!galleryOpen) opener.current?.focus();
  }, [galleryOpen]);
  const closeGallery = useCallback(() => {
    setGalleryOpen(false);
    opener.current?.focus();
  }, []);
  const step = useCallback((d: number) => setLightbox((i) => (i === null ? i : (i + d + all.length) % all.length)), [all.length]);

  // Keyboard: Escape closes the top layer, arrows move in the lightbox.
  useEffect(() => {
    if (!galleryOpen && lightbox === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (lightbox !== null) closeLightbox();
        else closeGallery();
      } else if (lightbox !== null && e.key === "ArrowRight") step(1);
      else if (lightbox !== null && e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [galleryOpen, lightbox, closeGallery, closeLightbox, step]);

  useEffect(() => {
    if (lightbox !== null) lightboxClose.current?.focus();
    else if (galleryOpen) galleryClose.current?.focus();
  }, [lightbox, galleryOpen]);

  const [main, ...rest] = collage.length ? collage : all.map((p) => p.src);
  const side = rest.slice(0, 2);

  return (
    <>
      <div className="relative">
        <div className="grid h-[260px] grid-cols-1 gap-2 overflow-hidden rounded-2xl sm:h-[380px] md:h-[460px] md:grid-cols-[2fr_1fr]">
          <button type="button" onClick={(e) => openPhoto(main, e)} className="relative h-full w-full overflow-hidden" aria-label={`Open photo 1 of ${name}`}>
            <Image src={main} alt={`${name}: main photo`} fill priority sizes="(min-width: 768px) 66vw, 100vw" className="object-cover transition duration-500 hover:scale-[1.02]" />
          </button>
          {side.length > 0 && (
            <div className="hidden grid-rows-2 gap-2 md:grid">
              {side.map((src, i) => (
                <button key={src} type="button" onClick={(e) => openPhoto(src, e)} className="relative h-full w-full overflow-hidden" aria-label={`Open photo ${i + 2} of ${name}`}>
                  <Image src={src} alt={`${name}: photo ${i + 2}`} fill sizes="33vw" className="object-cover transition duration-500 hover:scale-[1.02]" />
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={openGallery}
          className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-brand-ink shadow-md ring-1 ring-black/10 hover:bg-gray-50"
        >
          <Grid3X3 size={16} aria-hidden /> See all {sectionPhotos.length || all.length} photos
        </button>
      </div>

      {galleryOpen && (
        <div role="dialog" aria-modal="true" aria-label={`All photos of ${name}`} className="fixed inset-0 z-50 overflow-y-auto bg-white">
          <div className="sticky top-0 z-10 border-b border-gray-100 bg-white/95 backdrop-blur">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
              <p className="truncate font-serif text-2xl font-semibold text-brand-ink">{name}</p>
              <button ref={galleryClose} type="button" onClick={closeGallery} aria-label="Close photo gallery" className="rounded-full p-2 hover:bg-gray-100">
                <X size={22} />
              </button>
            </div>
            <nav aria-label="Photo sections" className="mx-auto max-w-5xl overflow-x-auto px-4 pb-3 sm:px-6">
              <ul className="flex gap-2">
                {sections.map((s) => (
                  <li key={s.id} className="shrink-0">
                    <a href={`#photos-${s.id}`} className="block rounded-full border border-gray-200 px-3 py-1.5 text-sm text-gray-700 hover:border-brand hover:text-brand-dark">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          <div className="mx-auto max-w-5xl space-y-12 px-4 py-8 sm:px-6">
            {sections.map((s) => (
              <section key={s.id} id={`photos-${s.id}`} className="scroll-mt-32">
                <h2 className="font-serif text-2xl font-semibold text-brand-ink">{s.title}</h2>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {s.images.map((src, i) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => openPhoto(src)}
                      className={`relative overflow-hidden rounded-xl bg-gray-100 ${s.images.length % 2 === 1 && i === 0 ? "aspect-[16/9] sm:col-span-2" : "aspect-[4/3]"}`}
                      aria-label={`Enlarge ${s.title} photo ${i + 1}`}
                    >
                      <Image src={src} alt={`${name}: ${s.title} ${i + 1}`} fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" />
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {lightbox !== null && all[lightbox] && (
        <div role="dialog" aria-modal="true" aria-label="Photo viewer" className="fixed inset-0 z-[60] flex flex-col bg-black/95 text-white">
          <div className="flex items-center justify-between px-4 py-3">
            <p className="text-sm text-white/80">
              {all[lightbox].section} · {lightbox + 1} / {all.length}
            </p>
            <button ref={lightboxClose} type="button" onClick={closeLightbox} aria-label="Close photo viewer" className="rounded-full p-2 hover:bg-white/10">
              <X size={24} />
            </button>
          </div>
          <div className="relative flex-1">
            <Image src={all[lightbox].src} alt={`${name}: ${all[lightbox].section}`} fill sizes="100vw" className="object-contain" />
          </div>
          <div className="flex items-center justify-center gap-6 py-4">
            <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className="rounded-full bg-white/10 p-3 hover:bg-white/20">
              <ChevronLeft size={22} />
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Next photo" className="rounded-full bg-white/10 p-3 hover:bg-white/20">
              <ChevronRight size={22} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
