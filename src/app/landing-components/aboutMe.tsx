"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties, ElementType, ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { LuBot, LuUser, LuWrench } from "react-icons/lu";
import {
  SiTypescript,
  SiReact,
  SiNextdotjs,
  SiTailwindcss,
  SiGreensock,
  SiNodedotjs,
  SiExpress,
  SiPostgresql,
  SiPrisma,
  SiMongodb,
  SiSocketdotio,
  SiDocker,
  SiAnthropic,
  SiOpenai,
} from "react-icons/si";
import { PiCursorFill } from "react-icons/pi";
import HeroTransition from "./hero-transition";

gsap.registerPlugin(ScrollTrigger);

const SECTION_LABEL = "ABOUT ME";
const SECTION_HANDLE = "@BROOTBULL";
const HEADLINE_LINES = ["Hi, I'm Arjit,", "I build things"] as const;

const KEY_POINTS: { label: string; value: string }[] = [
  { label: "Status", value: "Open to opportunities" },
  { label: "LeetCode", value: "160+ problems solved" },
  { label: "Based in", value: "Lucknow, India" },
  { label: "Off screen", value: "Gaming, sketching, graphic design" },
];

type Skill = { name: string; icon: ElementType; color: string };

const SKILLS: Skill[] = [
  { name: "TypeScript", icon: SiTypescript, color: "#3178C6" },
  { name: "React", icon: SiReact, color: "#61DAFB" },
  { name: "Next.js", icon: SiNextdotjs, color: "#FFFFFF" },
  { name: "Tailwind CSS", icon: SiTailwindcss, color: "#38BDF8" },
  { name: "GSAP", icon: SiGreensock, color: "#88CE02" },
  { name: "Node.js", icon: SiNodedotjs, color: "#5FA04E" },
  { name: "Express.js", icon: SiExpress, color: "#E4E4E7" },
  { name: "PostgreSQL", icon: SiPostgresql, color: "#6B93D6" },
  { name: "Prisma", icon: SiPrisma, color: "#A5B4FC" },
  { name: "MongoDB", icon: SiMongodb, color: "#47A248" },
  { name: "WebSockets", icon: SiSocketdotio, color: "#E4E4E7" },
  { name: "Docker", icon: SiDocker, color: "#2496ED" },
];

const AI_TOOLS: Skill[] = [
  { name: "Cursor", icon: PiCursorFill, color: "#E4E4E7" },
  { name: "Claude", icon: SiAnthropic, color: "#D97757" },
  { name: "ChatGPT", icon: SiOpenai, color: "#E4E4E7" },
];

const SCROLL_START = "top 80%";
/** Skills + AI blocks — fire a bit earlier on scroll. */
const SKILLS_SCROLL_START = "top 93%";
const AI_SCROLL_START = "top 95%";
const SCROLL_TOGGLE = "play none none reverse" as const;
const DIVIDER_DURATION = 0.72;
const META_DURATION = 0.42;
const META_STAGGER = 0.08;
const HEADLINE_DURATION = 0.8;
const HEADLINE_STAGGER = 0.1;
const REVEAL_DURATION = 0.7;
const REVEAL_STAGGER = 0.12;
const SKILL_STAGGER = 0.04;

const GALLERY_W = 920;
const GALLERY_H = 800;
const GALLERY_SCALE = 0.92;
/** Resting X offset (px) for shadow.png after gallery enter — negative = further left. */
const SHADOW_IMAGE_X_OFFSET = -40;

function Hl({ children }: { children: ReactNode }) {
  return <strong className="font-bold text-zinc-100">{children}</strong>;
}

function SkillItem({ skill, attr }: { skill: Skill; attr: string }) {
  const Icon = skill.icon;
  return (
    <li
      {...{ [attr]: "" }}
      className="flex items-center gap-3 text-sm text-zinc-200 opacity-0 lg:text-base"
    >
      <Icon size={26} style={{ color: skill.color }} aria-hidden />
      {skill.name}
    </li>
  );
}

export default function AboutMe() {
  const rootRef = useRef<HTMLElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const metaRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const skillsRef = useRef<HTMLDivElement>(null);
  const aiRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const divider = dividerRef.current;
    const meta = metaRef.current;
    const headline = headlineRef.current;
    const gallery = galleryRef.current;
    const right = rightRef.current;
    const skills = skillsRef.current;
    const ai = aiRef.current;
    if (
      !root ||
      !divider ||
      !meta ||
      !headline ||
      !gallery ||
      !right ||
      !skills ||
      !ai
    ) {
      return;
    }

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const metaItems = meta.querySelectorAll("[data-anim-meta]");
    const lineInners = headline.querySelectorAll("[data-anim-headline-line]");
    const galleryItems = gsap.utils.toArray<HTMLElement>(
      gallery.querySelectorAll(
        ".PorfileImg, .imageLC, .imageRC, .imageT, .imageB, .imageR",
      ),
    );
    const revealItems = right.querySelectorAll("[data-reveal]");
    const skillItems = skills.querySelectorAll("[data-skill]");
    const aiItems = ai.querySelectorAll("[data-ai]");
    const skillHeading = skills.querySelectorAll("[data-skill-heading]");
    const aiHeading = ai.querySelectorAll("[data-ai-heading]");

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set(divider, { scaleX: 1 });
        gsap.set(
          [
            ...metaItems,
            ...galleryItems,
            ...revealItems,
            ...skillHeading,
            ...skillItems,
            ...aiHeading,
            ...aiItems,
          ],
          { opacity: 1 },
        );
        gsap.set(lineInners, { yPercent: 0, opacity: 1 });
        galleryItems.forEach((el) => {
          if (el.classList.contains("imageLC")) {
            gsap.set(el, { x: SHADOW_IMAGE_X_OFFSET });
          }
        });
        return;
      }

      gsap.set(divider, { scaleX: 0, transformOrigin: "center center" });
      gsap.set(metaItems, { opacity: 0, y: 12 });
      gsap.set(lineInners, { yPercent: 110, opacity: 0 });

      const header = gsap.timeline({
        paused: true,
        scrollTrigger: {
          trigger: root,
          start: SCROLL_START,
          toggleActions: "play none none reverse",
        },
        defaults: { ease: "power3.out" },
      });
      header
        .fromTo(
          divider,
          { scaleX: 0 },
          { scaleX: 1, duration: DIVIDER_DURATION, ease: "power2.inOut" },
        )
        .fromTo(
          metaItems,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: META_DURATION, stagger: META_STAGGER },
          ">",
        )
        .fromTo(
          lineInners,
          { yPercent: 110, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: HEADLINE_DURATION,
            stagger: HEADLINE_STAGGER,
          },
          ">",
        );

      const startX = (el: HTMLElement): number => {
        if (el.classList.contains("imageLC")) return 150;
        if (el.classList.contains("imageRC")) return -150;
        if (el.classList.contains("imageR")) return -100;
        return 0;
      };
      const endX = (el: HTMLElement): number => {
        if (el.classList.contains("imageLC")) return SHADOW_IMAGE_X_OFFSET;
        return 0;
      };
      const startY = (el: HTMLElement): number => {
        if (el.classList.contains("PorfileImg")) return 100;
        if (el.classList.contains("imageT")) return 50;
        if (el.classList.contains("imageB")) return -50;
        return 0;
      };

      gsap.set(galleryItems, {
        opacity: 0,
        filter: "blur(5px)",
        x: (_i: number, el: HTMLElement) => startX(el),
        y: (_i: number, el: HTMLElement) => startY(el),
      });

      gsap.timeline({
        scrollTrigger: {
          trigger: gallery,
          start: SCROLL_START,
          toggleActions: "play none none reverse",
        },
      }).fromTo(
        galleryItems,
        {
          opacity: 0,
          filter: "blur(5px)",
          x: (_i: number, el: HTMLElement) => startX(el),
          y: (_i: number, el: HTMLElement) => startY(el),
        },
        {
          opacity: 1,
          filter: "blur(0px)",
          x: (_i: number, el: HTMLElement) => endX(el),
          y: 0,
          ease: "circ.out",
          duration: 1.2,
          stagger: 0.2,
        },
      );

      const reveal = (
        trigger: Element,
        targets: NodeListOf<Element>,
        stagger: number,
        y: number,
        start: string,
        toggleActions: string = "play none none reverse",
      ) => {
        if (!targets.length) return;
        gsap.set(targets, { opacity: 0, y });
        gsap.fromTo(
          targets,
          { opacity: 0, y },
          {
            opacity: 1,
            y: 0,
            duration: REVEAL_DURATION,
            stagger,
            ease: "power3.out",
            scrollTrigger: {
              trigger,
              start,
              toggleActions,
            },
          },
        );
      };

      reveal(right, revealItems, REVEAL_STAGGER, 24, SCROLL_START);
      reveal(skills, skillHeading, 0, 12, SKILLS_SCROLL_START);
      reveal(skills, skillItems, SKILL_STAGGER, 16, SKILLS_SCROLL_START);
      reveal(ai, aiHeading, 0, 12, AI_SCROLL_START);
      reveal(ai, aiItems, SKILL_STAGGER, 16, AI_SCROLL_START);
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={rootRef}
      id="about"
      className="bg-section-bg relative h-fit w-full pb-20 px-20 pt-10"
    >
      <header className="mb-10 w-full">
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
            <LuUser
              className="size-3.5 shrink-0 text-red-800 md:size-4"
              strokeWidth={2}
              aria-hidden
            />
            {SECTION_LABEL}
          </span>
          <span
            data-anim-meta
            className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-100 opacity-0 sm:text-[11px] md:text-xs"
          >
            {SECTION_HANDLE}
          </span>
        </div>

        <div className="mt-6 md:mt-8">
          <h2
            ref={headlineRef}
            className="play-regular max-w-3xl text-[clamp(2rem,5.5vw,3.25rem)] font-bold leading-[1.05] tracking-[-0.02em] text-white md:text-[clamp(2.5rem,6vw,5rem)]"
          >
            {HEADLINE_LINES.map((line) => (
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
        </div>
      </header>

      <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-16">
        <div
          ref={galleryRef}
          className="relative isolate w-full lg:w-[var(--gw)] lg:shrink-0 lg:h-[var(--gh)]"
          style={
            {
              "--gw": `${GALLERY_W * GALLERY_SCALE}px`,
              "--gh": `${GALLERY_H * GALLERY_SCALE}px`,
            } as CSSProperties
          }
        >
          <div
            className="absolute left-0 top-0 hidden origin-top-left flex-row gap-2 p-2 lg:flex"
            style={{
              width: GALLERY_W,
              height: GALLERY_H,
              transform: `scale(${GALLERY_SCALE})`,
            }}
          >
            <div className="flex flex-4 flex-col items-center justify-center blur-[2px] hover:blur-none">
              <div className="flex h-[36rem] w-full flex-col justify-center gap-2">
                <Image
                  className="imageT ml-auto size-52 opacity-0"
                  height={1000}
                  width={800}
                  alt=""
                  src="/media/gallery/sketch.jpg"
                />
                <Image
                  className="imageLC mr-auto scale-100 opacity-0"
                  height={1000}
                  width={800}
                  alt=""
                  src="/media/gallery/shadow.png"
                />
                <Image
                  className="imageB ml-auto size-52 opacity-0"
                  height={1000}
                  width={800}
                  alt=""
                  src="/media/gallery/chess.png"
                />
              </div>
            </div>

            <div className="flex flex-5 flex-col items-center justify-center">
              <div className="PorfileImg z-10 h-[40rem] w-full bg-linear-to-b from-transparent via-white/30 to-transparent opacity-0 drop-shadow-2xl/90">
                <Image
                  className="scale-[1.55] mt-5"
                  height={1000}
                  width={800}
                  alt="Arjit"
                  src="/media/gallery/profile.png"
                  priority
                />
              </div>
            </div>

            <div className="flex flex-4 flex-col items-center justify-center blur-[2px] hover:blur-none">
              <div className="z-9 flex h-[36rem] w-full flex-col gap-2">
                <Image
                  className="imageT aspect-square size-36 opacity-0"
                  height={1000}
                  width={800}
                  alt=""
                  src="/media/gallery/Broot.png"
                />
                <Image
                  className="imageRC z-9 w-full scale-100 opacity-0"
                  height={1000}
                  width={800}
                  alt=""
                  src="/media/gallery/Askull.jpg"
                />
                <Image
                  className="imageB h-52 w-40 opacity-0"
                  height={1000}
                  width={800}
                  alt=""
                  src="/media/gallery/image.jpg"
                />
              </div>
            </div>

            <div className="-z-2 flex flex-2 flex-col items-center justify-center blur-[2px] hover:blur-none">
              <div className="-z-2 h-40 w-full">
                <Image
                  className="imageR -z-2 scale-100 opacity-0"
                  height={1000}
                  width={800}
                  alt=""
                  src="/media/gallery/sketch2.jpg"
                />
              </div>
            </div>
          </div>

          <Image
            className="imageB mx-auto flex w-full max-w-lg scale-100 opacity-0 sm:max-w-xl lg:hidden"
            height={1000}
            width={800}
            alt="Arjit"
            src="/media/gallery/about.png"
          />
        </div>

        <div ref={rightRef} className="play-regular relative min-w-0 flex-1">
          <div
            data-reveal
            className="pointer-events-none mb-6 flex justify-end opacity-0 lg:absolute lg:right-0 lg:-top-40 lg:mb-0 lg:block"
          >
            <Image
              src="/media/aboutBot.png"
              alt="Developer illustration"
              width={1024}
              height={682}
              className="h-auto w-48 object-contain sm:w-56 lg:w-74"
            />
          </div>

          <p
            data-reveal
            className="play-regular text-base font-medium leading-relaxed text-zinc-300 opacity-0 lg:text-2xl"
          >
            I'm a <strong className="font-bold text-zinc-100">full-stack developer</strong>{" "}
            who enjoys <strong className="font-bold text-zinc-100">problem-solving</strong>{" "}
            and building products. I've worked on a{" "}
            <strong className="font-bold text-zinc-100">multiplayer chess platform</strong>,
            an <strong className="font-bold text-zinc-100">AI-powered task manager</strong>{" "}
            and interactive side projects.
          </p>

          <p
            data-reveal
            className="mt-4 play-regular text-base font-medium leading-relaxed text-zinc-300 opacity-0 lg:text-2xl"
          >
            I enjoy building across the stack, creating{" "}
            <strong className="font-bold text-zinc-100">responsive interfaces</strong>,{" "}
            <strong className="font-bold text-zinc-100">backend systems</strong> and{" "}
            <strong className="font-bold text-zinc-100">real-time features</strong> with
            a focus on <strong className="font-bold text-zinc-100">clean code</strong>{" "}
            and <strong className="font-bold text-zinc-100">practical solutions</strong>.
          </p>

          <ul className="mt-8 border-t border-white/10">
            {KEY_POINTS.map((point) => (
              <li
                key={point.label}
                data-reveal
                className="grid grid-cols-[100px_1fr] text-lg items-baseline gap-4 border-b border-white/10 py-3 opacity-0 lg:grid-cols-[130px_1fr]"
              >
                <span className="text-zinc-500">{point.label}</span>
                <span className="font-bold text-zinc-100">{point.value}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className=" w-full border-t border-white/10 pt-8 mb-10">
        <div ref={skillsRef}>
          <span
            data-skill-heading
            className="mb-6 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-100 opacity-0 sm:text-[11px] md:text-xs"
          >
            <LuWrench
              className="size-3.5 shrink-0 text-red-800 md:size-4"
              strokeWidth={2}
              aria-hidden
            />
            What I build with
          </span>
          <ul className="play-regular grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {SKILLS.map((skill) => (
              <SkillItem key={skill.name} skill={skill} attr="data-skill" />
            ))}
          </ul>
        </div>

        <div ref={aiRef} className="mt-15">
          <span
            data-ai-heading
            className="mb-6 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-100 opacity-0 sm:text-[11px] md:text-xs"
          >
            <LuBot
              className="size-3.5 shrink-0 text-red-800 md:size-4"
              strokeWidth={2}
              aria-hidden
            />
            AI tools I pair with
          </span>
          <ul className="play-regular grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {AI_TOOLS.map((tool) => (
              <SkillItem key={tool.name} skill={tool} attr="data-ai" />
            ))}
          </ul>
        </div>
      </div>
      <HeroTransition sectionRef={rootRef} placement="section-exit" />
    </section>
  );
}