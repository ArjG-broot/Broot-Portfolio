"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LuArrowRightToLine } from "react-icons/lu";
import { SlantFace } from "@/app/landing-components/hero_action";

gsap.registerPlugin(ScrollTrigger);

export type ExperienceItem = {
  id: string;
  company: string;
  logoSrc: string;
  heroSrc: string;
  role: string;
  duration: string;
  location: string;
  badge: string;
  summary: string;
  tags: string[];
  tech: string[];
  ctaLabel: string;
  ctaHref: string;
};

export const EXPERIENCE_ITEMS: ExperienceItem[] = [
  {
    id: "nyx",
    company: "NYX",
    logoSrc: "/media/nyx-logo.png",
    heroSrc: "/media/nyxhero.png",
    role: "Full-stack Developer Intern",
    duration: "OCT 2025 – JUN 2026 · 9 MOS",
    location: "Remote",
    badge: "Owned the frontend · Shipped to production",
    summary:
      "Contributed to the redesign, optimization and development of an AI-powered advertising platform for managing and publishing social media campaigns.",
    tags: [
      "Complete UI Redesign",
      "Dark / Light Themes",
      "Application Optimization",
      "Frontend & Backend Integration",
      "AI Media Workflows",
      "Campaign Management",
    ],
    tech: ["TypeScript", "React", "Next.js", "Tailwind CSS", "REST APIs"],
    ctaLabel: "View details",
    ctaHref: "/Resume",
  },
];

export function ExperienceShowcaseList() {
  const router = useRouter();
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = listRef.current;
    if (!container) return;

    const cards = gsap.utils.toArray<HTMLElement>(
      container.querySelectorAll("[data-exp-card]"),
    );
    if (!cards.length) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set(cards, { opacity: 1, y: 0, scale: 1 });
        cards.forEach((card) => {
          const heroImg = card.querySelector("[data-exp-hero-img]");
          if (heroImg) {
            gsap.set(heroImg, { scale: 1, y: 0 });
          }
        });
        return;
      }

      cards.forEach((card) => {
        gsap.set(card, {
          opacity: 0,
          y: 48,
          scale: 0.85,
          transformOrigin: "center center",
        });

        gsap.to(card, {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.85,
          ease: "power3.out",
          scrollTrigger: {
            trigger: card,
            start: "top 85%",
            toggleActions: "play none none reverse",
          },
        });

        const heroImg = card.querySelector("[data-exp-hero-img]");
        if (heroImg) {
          gsap.fromTo(
            heroImg,
            { scale: 1.08, y: -10 },
            {
              scale: 1,
              y: 10,
              ease: "none",
              scrollTrigger: {
                trigger: card,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.8,
              },
            },
          );
        }
      });
    }, container);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={listRef} className="flex flex-col gap-10">
      {EXPERIENCE_ITEMS.map((item) => (
        <article
          key={item.id}
          data-exp-card
          className="group/card grid grid-cols-1 overflow-hidden rounded-3xl bg-zinc-900 opacity-0 shadow-[0_24px_80px_rgb(0_0_0_/_0.35)] lg:grid-cols-2"
        >
          {/* Left info box */}
          <div className="flex flex-col justify-between gap-8 p-6 ">
            <div className="space-y-4 pb-12 border border-b-zinc-600/50 border-transparent">
              {/* Top row: Logo in top-left + Duration */}
              <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
                <div className="flex items-center gap-3">
                  <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-zinc-950 p-1.5">
                    <Image
                      src={item.logoSrc}
                      alt={`${item.company} logo`}
                      width={136}
                      height={80}
                      className="h-auto w-full object-contain"
                    />
                  </div>
                  <div className="flex flex-col ">
                    <h3 className="play-regular font-bold tracking-tight text-zinc-100 lg:text-3xl">
                      {item.company}
                    </h3>
                     <h3 className="play-regular font-bold tracking-tight text-zinc-400 lg:text-xl">
                      {item.role}
                    </h3>
                  </div>
                </div>
                <h3 className="play-regular font-bold text-zinc-100 lg:text-base tracking-wider">
                      {item.duration}
                </h3>
              </div>
              {/* Summary */}
              <p className="text-xl font-semibold play-regular leading-relaxed ml-2 text-zinc-300 mb-8 pb-20 border border-transparent border-b-zinc-600/50">
                {item.summary}
              </p>

              {/* Tags */}
                <h3 className="play-regular font-bold text-zinc-100 lg:text-base ml-2 tracking-wider">
                     KEY CONTRIBUTIONS
                </h3>
              <div className="flex flex-wrap gap-2 ml-2 pt-1">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-zinc-700/60 px-2.5 py-1 text-base text-zinc-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Bottom CTA matching ProjectShowcase */}
            <div className="flex flex-wrap items-end gap-2 justify-between t-2 md:gap-2.5">
               {/* Tech row */}
              <p className="font-mono text-sm leading-relaxed text-zinc-500 md:text-[0.9375rem]">
                {item.tech.map((word, i) => (
                  <span key={word} className=" rounded-full border border-zinc-600/50 px-3 py-1 mx-1">
                    {word}
                  </span>
                ))}
              </p>
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => router.push(item.ctaHref)}
                className="group block cursor-pointer duration-200 transition-[filter] hover:[filter:drop-shadow(0_0_18px_var(--showcase-cta-glow))] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-400"
                style={
                  {
                    ["--showcase-cta-glow"]: "rgb(239 68 68 / 0.7)",
                  } as CSSProperties
                }
              >
                <SlantFace
                  side="right"
                  size="default"
                  icon={
                    <LuArrowRightToLine
                      className="size-4 md:size-[1.125rem]"
                      strokeWidth={2.25}
                      aria-hidden
                    />
                  }
                  label={item.ctaLabel}
                  bgClass="bg-red-700"
                  textClass="text-white"
                />
              </button>
            </div>
          </div>

          {/* Right hero image integrated into the card */}
          <div className="relative min-h-[260px] overflow-hidden bg-zinc-950 sm:min-h-[340px] lg:min-h-full">
            <div
              data-exp-hero-img
              className="relative h-full w-full will-change-transform"
            >
              <Image
                src={item.heroSrc}
                alt={`${item.company} platform preview`}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-center object-fill transition-transform duration-700 ease-out group-hover/card:scale-[1.03]"
              />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
