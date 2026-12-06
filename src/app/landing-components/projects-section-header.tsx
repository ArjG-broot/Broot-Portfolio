"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LuArrowRightToLine, LuFolderOpen } from "react-icons/lu";
import { SlantFace } from "./hero_action";

gsap.registerPlugin(ScrollTrigger);

/** Edit headline copy here (max ~2 lines when rendered). */
export const PROJECTS_HEADLINE_LINES = ["Work That Speaks", "Louder"] as const;

export const PROJECTS_SECTION_LABEL = "MY PROJECTS";
export const PROJECTS_HANDLE = "@BROOTBULL";

/** ScrollTrigger start for the header entrance timeline. */
export const PROJECTS_HEADER_SCROLL_START = "top 80%";

/** Top rule grows from center (scaleX 0 → 1) before headline runs. */
export const PROJECTS_ANIM_DIVIDER_DURATION = 0.72;

export const PROJECTS_ANIM_META_DURATION = 0.42;
export const PROJECTS_ANIM_LABEL_STAGGER = 0.08;
export const PROJECTS_ANIM_HEADLINE_DURATION = 0.8;
export const PROJECTS_ANIM_HEADLINE_STAGGER = 0.1;
export const PROJECTS_ANIM_BUTTON_DURATION = 0.5;

export default function ProjectsSectionHeader() {
  const router = useRouter();
  const rootRef = useRef<HTMLElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const metaRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const buttonRef = useRef<HTMLDivElement>(null);
  const peekRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (
      !root ||
      !dividerRef.current ||
      !metaRef.current ||
      !headlineRef.current
    ) {
      return;
    }

    const metaItems = metaRef.current.querySelectorAll("[data-anim-meta]");
    const lineInners = headlineRef.current.querySelectorAll(
      "[data-anim-headline-line]",
    );
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set(dividerRef.current, { scaleX: 1 });
        gsap.set(metaItems, { opacity: 1, y: 0 });
        gsap.set(lineInners, { yPercent: 0, opacity: 1 });
        if (buttonRef.current) {
          gsap.set(buttonRef.current, { opacity: 1, y: 0 });
        }
        if (peekRef.current) {
          gsap.set(peekRef.current, { opacity: 1, y: 0 });
        }
        return;
      }

      gsap.set(dividerRef.current, {
        scaleX: 0,
        transformOrigin: "center center",
      });
      gsap.set(metaItems, { opacity: 0, y: 12 });
      gsap.set(lineInners, { yPercent: 110, opacity: 0 });
      if (buttonRef.current) {
        gsap.set(buttonRef.current, { opacity: 0, y: 20 });
      }
      if (peekRef.current) {
        gsap.set(peekRef.current, { opacity: 0, y: 38 });
      }

      const tl = gsap.timeline({
        paused: true,
        scrollTrigger: {
          trigger: root,
          start: PROJECTS_HEADER_SCROLL_START,
          toggleActions: "play none none reverse",
        },
        defaults: { ease: "power3.out" },
      });

      tl.fromTo(
        dividerRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: PROJECTS_ANIM_DIVIDER_DURATION,
          ease: "power2.inOut",
        },
      );

      tl.fromTo(
        metaItems,
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: PROJECTS_ANIM_META_DURATION,
          stagger: PROJECTS_ANIM_LABEL_STAGGER,
        },
        ">",
      );

      tl.fromTo(
        lineInners,
        { yPercent: 110, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: PROJECTS_ANIM_HEADLINE_DURATION,
          stagger: PROJECTS_ANIM_HEADLINE_STAGGER,
        },
        ">",
      );

      if (buttonRef.current) {
        tl.fromTo(
          buttonRef.current,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: PROJECTS_ANIM_BUTTON_DURATION },
          ">",
        );
      }

      if (peekRef.current) {
        tl.fromTo(
          peekRef.current,
          { opacity: 0, y: 38 },
          { opacity: 1, y: 0, duration: 1.2, ease: "circ.out" },
          ">",
        );
      }
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <header ref={rootRef} className="mb-10 w-full">
      <div
        ref={dividerRef}
        className="h-px w-full origin-center scale-x-0 bg-white/[0.12]"
        aria-hidden
      />

      <div
        ref={metaRef}
        className="mt-4 flex items-center justify-between gap-4 md:mt-5"
      >
        <span
          data-anim-meta
          className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-100 opacity-0 sm:text-[11px] md:text-xs"
        >
          <LuFolderOpen
            className="size-3.5 shrink-0 text-red-800 md:size-4"
            strokeWidth={2}
            aria-hidden
          />
          {PROJECTS_SECTION_LABEL}
        </span>
        <span
          data-anim-meta
          className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-100 opacity-0 sm:text-[11px] md:text-xs"
        >
          {PROJECTS_HANDLE}
        </span>
      </div>

      <div className="mt-6 flex flex-col items-start gap-6 md:mt-8 md:flex-row md:items-end md:justify-between md:gap-8">
        <h2
          ref={headlineRef}
          className="play-regular max-w-3xl text-[clamp(2rem,5.5vw,3.25rem)] font-bold leading-[1.05] tracking-[-0.02em] text-white md:text-[clamp(2.5rem,6vw,5rem)]"
        >
          {PROJECTS_HEADLINE_LINES.map((line) => (
            <span key={line} className="block overflow-hidden">
              <span
                data-anim-headline-line
                className="block will-change-transform"
              >
                {line}
              </span>
            </span>
          ))}
        </h2>

        <div ref={buttonRef} className="relative shrink-0 opacity-0">
          <div
            className="pointer-events-none absolute bottom-[calc(100%-4px)] left-1/2 -translate-x-1/4"
            aria-hidden
          >
            <div ref={peekRef} className="opacity-0">
              <Image
                src="/media/showcase-chess-peek.png"
                alt=""
                width={420}
                height={380}
                className="h-[5.5rem] w-auto object-contain object-bottom sm:h-28 md:h-36 lg:h-40"
              />
            </div>
          </div>

          <button
            type="button"
            suppressHydrationWarning
            onClick={() => router.push("/MyProjects")}
            className="group relative z-10 block cursor-pointer duration-200 hover:drop-shadow-[0_0_18px_rgb(220_38_38_/0.65)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200"
          >
            <SlantFace
              side="right"
              icon={
                <LuArrowRightToLine
                  className="size-4 md:size-[1.125rem]"
                  strokeWidth={2.25}
                  aria-hidden
                />
              }
              label="View more projects"
              bgClass="bg-red-800"
              textClass="text-zinc-200"
            />
          </button>
        </div>
      </div>
    </header>
  );
}
