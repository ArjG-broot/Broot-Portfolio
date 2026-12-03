"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LuArrowRightToLine, LuExternalLink } from "react-icons/lu";
import { FaGithub } from "react-icons/fa6";
import { ProjectData } from "@/app/data.config";
import { SlantFace } from "@/app/landing-components/hero_action";

gsap.registerPlugin(ScrollTrigger);

/** Tunable layout, motion, and interaction values. */
export const PROJECT_SHOWCASE_CONFIG = {
  /** ScrollTrigger start for the enter timeline. */
  scrollTriggerStart: "top 80%",
  /** Center card width; overall card ≈ 3:4 with info block below the image. */
  CARD_WIDTH: "clamp(340px, 63vw, 830px)",
  /** Landscape crop for the hero image inside the card (w/h). */
  IMAGE_ASPECT: "2 / 1",
  /** Side panel width as a fraction of center card width (lg+). */
  SIDE_WIDTH_RATIO: 0.88,
  /** Fraction of each side image width tucked behind the center card (0.35–0.4). */
  SIDE_OVERLAP_RATIO: 0.4,
  SIDE_ASPECT: "4 / 3",
  /** 3D tilt on Y axis (deg); applied via GSAP rotationY only. */
  SIDE_ROTATE_Y: 18,
  /** Flat spin on Z (deg); left negative, right positive — via GSAP rotationZ. */
  SIDE_ROTATE_Z: 4,
  PERSPECTIVE: 2000,
  /** Depth sort: center in front of tilted sides (translateZ). */
  CENTER_DEPTH_Z: 100,
  SIDE_DEPTH_Z: -100,
  /** Default side blur (px). */
  sideBlurPx: 3,
  sideBrightness: 0.75,
  sideHoverBrightness: 0.95,
  sideScale: 0.9,
  sideHoverBlurPx: 0,
  /** Image hover scale inside rounded frame. */
  imageZoomScale: 1.03,
  imageZoomDuration: 0.4,
  centerEnterDuration: 1.15,
  centerPeekDuration: 1.2,
  sideEnterStagger: 0,
  /** Start sides this many seconds before the center enter finishes (overlap). */
  sideEnterOverlapSec: 0.45,
  sideEnterDistancePx: 80,
  sideEnterDuration: 0.85,
} as const;

export type ProjectShowcaseAccent = {
  /** Mono label above the title */
  categoryClass: string;
  /** Slanted “See more” button background */
  ctaBgClass: string;
  /** Slanted button label + icon color */
  ctaTextClass: string;
  /** Matching hover glow for the See more button (drop-shadow color). */
  ctaHoverGlow: string;
};

/** Used when a project has no `showcaseAccent` in data.config. */
export const DEFAULT_PROJECT_SHOWCASE_ACCENT: ProjectShowcaseAccent = {
  categoryClass: "text-red-500",
  ctaBgClass: "bg-red-700",
  ctaTextClass: "text-white",
  ctaHoverGlow: "rgb(239 68 68 / 0.7)",
};

const GITHUB_SHOWCASE_LINK = {
  bgClass: "bg-zinc-950",
  textClass: "text-white",
  hoverGlow: "rgb(228 228 231 / 0.45)",
} as const;

/** Subtle blurred stage glow from the See more `ctaBgClass` (default zinc-700). */
export function showcaseHighlightBlurClass(
  accent: ProjectShowcaseAccent,
): string {
  const base = accent.ctaBgClass.replace(/\/\d+$/, "");
  return base.startsWith("bg-") ? `${base}/20` : "bg-red-700/20";
}

/** Pick CTA label color from a Tailwind `bg-*` class (light bg → dark text). */
export function ctaTextClassForBg(bgClass: string): string {
  if (/zinc-100|zinc-200|zinc-300|yellow-|amber-100|amber-200/.test(bgClass)) {
    return "text-zinc-900";
  }
  return "text-white";
}

export type ProjectShowcaseProps = {
  category: string;
  title: string;
  description: string;
  keywords?: string[];
  images: [string, string, string];
  githubUrl: string;
  liveUrl: string;
  detailsHref: string;
  features?: { label: string; text: string }[];
  accentColor?: string;
  showcaseAccent?: ProjectShowcaseAccent;
  /** Blurred background highlight; defaults to zinc-700 when accent is omitted in data. */
  backgroundHighlightClass?: string;
  /** Optional decorative art above the center hero image (e.g. first showcase). */
  centerPeekImage?: string;
};

export default function ProjectShowcase({
  category,
  title,
  description,
  keywords,
  images,
  githubUrl,
  liveUrl,
  detailsHref,
  features,
  accentColor = "bg-red-950/25",
  showcaseAccent = DEFAULT_PROJECT_SHOWCASE_ACCENT,
  backgroundHighlightClass = "bg-red-700/20",
  centerPeekImage,
}: ProjectShowcaseProps) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const [centerMain, leftMain, rightMain] = images;

  const sideBaseFilter = `blur(${PROJECT_SHOWCASE_CONFIG.sideBlurPx}px) brightness(${PROJECT_SHOWCASE_CONFIG.sideBrightness})`;

  const sideTransformRest = (side: "left" | "right") => ({
    rotationY:
      side === "left"
        ? PROJECT_SHOWCASE_CONFIG.SIDE_ROTATE_Y
        : -PROJECT_SHOWCASE_CONFIG.SIDE_ROTATE_Y,
    rotationZ:
      side === "left"
        ? -PROJECT_SHOWCASE_CONFIG.SIDE_ROTATE_Z
        : PROJECT_SHOWCASE_CONFIG.SIDE_ROTATE_Z,
    transformOrigin: side === "left" ? "right center" : "left center",
    transformPerspective: PROJECT_SHOWCASE_CONFIG.PERSPECTIVE,
    z: PROJECT_SHOWCASE_CONFIG.SIDE_DEPTH_Z,
    scale: PROJECT_SHOWCASE_CONFIG.sideScale,
    filter: sideBaseFilter,
  });

  const centerTransformRest = () => ({
    z: PROJECT_SHOWCASE_CONFIG.CENTER_DEPTH_Z,
  });

  const stageCssVars = {
    ["--showcase-card-w" as string]: PROJECT_SHOWCASE_CONFIG.CARD_WIDTH,
    ["--showcase-side-w" as string]: `calc(${PROJECT_SHOWCASE_CONFIG.SIDE_WIDTH_RATIO} * (${PROJECT_SHOWCASE_CONFIG.CARD_WIDTH}))`,
  } as const;

  const leftSidePosition = {
    left: `calc(50% - var(--showcase-card-w) / 2 - var(--showcase-side-w) * ${1 - PROJECT_SHOWCASE_CONFIG.SIDE_OVERLAP_RATIO})`,
  } as const;

  const rightSidePosition = {
    left: `calc(50% + var(--showcase-card-w) / 2 - var(--showcase-side-w) * ${PROJECT_SHOWCASE_CONFIG.SIDE_OVERLAP_RATIO})`,
  } as const;

  const navigateDetails = useCallback(() => {
    router.push(detailsHref);
  }, [router, detailsHref]);

  useEffect(() => {
    const root = rootRef.current;
    const center = centerRef.current;
    const left = leftRef.current;
    const right = rightRef.current;
    if (!root || !center || !left || !right) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const imgTargets = root.querySelectorAll<HTMLElement>(
      "[data-showcase-zoom-target]",
    );
    const centerPeek = centerPeekImage
      ? root.querySelector<HTMLElement>(".showcase-center-peek")
      : null;

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set(center, {
          scale: 1,
          y: 0,
          opacity: 1,
          ...centerTransformRest(),
        });
        gsap.set(left, { ...sideTransformRest("left"), x: 0, opacity: 1 });
        gsap.set(right, { ...sideTransformRest("right"), x: 0, opacity: 1 });
        if (centerPeek) {
          gsap.set(centerPeek, { opacity: 1, y: 0 });
        }
        return;
      }

      gsap.set(center, {
        scale: 0.9,
        y: 40,
        opacity: 0,
        ...centerTransformRest(),
      });
      gsap.set(left, {
        ...sideTransformRest("left"),
        x: PROJECT_SHOWCASE_CONFIG.sideEnterDistancePx,
        opacity: 0,
      });
      gsap.set(right, {
        ...sideTransformRest("right"),
        x: -PROJECT_SHOWCASE_CONFIG.sideEnterDistancePx,
        opacity: 0,
      });
      if (centerPeek) {
        gsap.set(centerPeek, { opacity: 0, y: 38, visibility: "visible" });
      }

      const tl = gsap.timeline({
        paused: true,
        scrollTrigger: {
          trigger: root,
          start: PROJECT_SHOWCASE_CONFIG.scrollTriggerStart,
          toggleActions: "play none none reverse",
        },
        defaults: { ease: "power3.out" },
      });

      const { centerEnterDuration, sideEnterOverlapSec } =
        PROJECT_SHOWCASE_CONFIG;

      tl.fromTo(
        center,
        { scale: 0.9, y: 40, opacity: 0, ...centerTransformRest() },
        {
          scale: 1,
          y: 0,
          opacity: 1,
          ...centerTransformRest(),
          duration: centerEnterDuration,
        },
        "center",
      );

      tl.fromTo(
        left,
        {
          ...sideTransformRest("left"),
          x: PROJECT_SHOWCASE_CONFIG.sideEnterDistancePx,
          opacity: 0,
        },
        {
          ...sideTransformRest("left"),
          x: 0,
          opacity: 1,
          duration: PROJECT_SHOWCASE_CONFIG.sideEnterDuration,
        },
        `center+=${centerEnterDuration - sideEnterOverlapSec}`,
      );

      if (centerPeek) {
        tl.fromTo(
          centerPeek,
          { opacity: 0, y: 38 },
          {
            opacity: 1,
            y: 0,
            duration: PROJECT_SHOWCASE_CONFIG.centerPeekDuration,
            ease: "circ.out",
          },
          `center+=${centerEnterDuration}`,
        );
      }

      tl.fromTo(
        right,
        {
          ...sideTransformRest("right"),
          x: -PROJECT_SHOWCASE_CONFIG.sideEnterDistancePx,
          opacity: 0,
        },
        {
          ...sideTransformRest("right"),
          x: 0,
          opacity: 1,
          duration: PROJECT_SHOWCASE_CONFIG.sideEnterDuration,
        },
        "<",
      );

      imgTargets.forEach((el) => {
        const onEnter = () => {
          gsap.to(el, {
            scale: PROJECT_SHOWCASE_CONFIG.imageZoomScale,
            duration: PROJECT_SHOWCASE_CONFIG.imageZoomDuration,
            ease: "power2.out",
          });
        };
        const onLeave = () => {
          gsap.to(el, {
            scale: 1,
            duration: PROJECT_SHOWCASE_CONFIG.imageZoomDuration,
            ease: "power2.out",
          });
        };
        el.addEventListener("mouseenter", onEnter);
        el.addEventListener("mouseleave", onLeave);
      });
    }, root);

    return () => ctx.revert();
  }, [centerMain, leftMain, rightMain, centerPeekImage]);

  const onSideEnter = (side: "left" | "right") => {
    const el = side === "left" ? leftRef.current : rightRef.current;
    const other = side === "left" ? rightRef.current : leftRef.current;
    if (!el) return;
    gsap.to(el, {
      filter: `blur(${PROJECT_SHOWCASE_CONFIG.sideHoverBlurPx}px) brightness(${PROJECT_SHOWCASE_CONFIG.sideHoverBrightness})`,
      duration: 0.45,
      ease: "power2.out",
    });
    gsap.set(el, { zIndex: 2 });
    if (other) gsap.set(other, { zIndex: 1 });
  };

  const onSideLeave = (side: "left" | "right") => {
    const el = side === "left" ? leftRef.current : rightRef.current;
    if (!el) return;
    gsap.to(el, {
      filter: `blur(${PROJECT_SHOWCASE_CONFIG.sideBlurPx}px) brightness(${PROJECT_SHOWCASE_CONFIG.sideBrightness})`,
      duration: 0.45,
      ease: "power2.out",
    });
    gsap.set(el, { zIndex: 1 });
  };

  return (
    <section
      ref={rootRef}
      className="relative mx-auto my-12 w-full max-w-[1800px] overflow-x-clip overflow-y-visible sm:px-6 lg:my-20"
    >
      <div
        className={`pointer-events-none absolute top-1/2 left-1/2 z-0 h-[70%] w-[85%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl ${backgroundHighlightClass}`}
        aria-hidden
      />

      <div
        ref={stageRef}
        className="relative flex min-h-[28rem] items-center justify-center overflow-visible lg:min-h-[36rem]"
        style={stageCssVars}
      >
        {/* Left */}
        <div
          ref={leftRef}
          data-showcase-left
          role="button"
          tabIndex={0}
          onClick={navigateDetails}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateDetails();
            }
          }}
          onMouseEnter={() => onSideEnter("left")}
          onMouseLeave={() => onSideLeave("left")}
          className="absolute top-1/2 z-[1] hidden w-[var(--showcase-side-w)] -translate-y-1/2 cursor-pointer overflow-hidden rounded-xl will-change-transform lg:block"
          style={{
            ...leftSidePosition,
            aspectRatio: PROJECT_SHOWCASE_CONFIG.SIDE_ASPECT,
          }}
        >
          <div
            data-showcase-zoom-target
            className="relative h-full w-full origin-center will-change-transform"
          >
            <Image
              src={leftMain}
              alt=""
              fill
              sizes="420px"
              className="object-cover"
            />
          </div>
        </div>

        {/* Center card */}
        <div
          ref={centerRef}
          className="relative z-10 w-full max-w-[min(100%,var(--showcase-card-w))]"
          style={{ width: PROJECT_SHOWCASE_CONFIG.CARD_WIDTH }}
        >
          {centerPeekImage ? (
            <div
              className="pointer-events-none absolute left-[95%] -top-22 -translate-y-[46%] sm:left-[65%] md:-translate-y-[50%]"
              aria-hidden
            >
              <div className="showcase-center-peek opacity-0">
                <Image
                  src={centerPeekImage}
                  alt=""
                  width={420}
                  height={380}
                  className="h-[5.5rem] w-auto object-contain object-bottom sm:h-38 md:h-42 lg:h-50"
                />
              </div>
            </div>
          ) : null}
          <article className="overflow-hidden rounded-3xl bg-zinc-900 text-zinc-900 shadow-[0_24px_80px_rgb(0_0_0_/_0.35)]">
            <div
              data-showcase-hit
              role="button"
              tabIndex={0}
              onClick={navigateDetails}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  navigateDetails();
                }
              }}
              className="relative w-full cursor-pointer overflow-hidden rounded-t-3xl bg-zinc-200"
              style={{ aspectRatio: PROJECT_SHOWCASE_CONFIG.IMAGE_ASPECT }}
            >
              <div
                data-showcase-zoom-target
                className="absolute inset-0 origin-center will-change-transform"
              >
                <Image
                  src={centerMain}
                  alt={title}
                  fill
                  priority={false}
                  sizes="(max-width: 768px) 100vw, 620px"
                  className="object-contain scale-103"
                />
              </div>
            </div>

            <div className="flex flex-col gap-4 p-5 md:p-6">
              <ShowcaseInfo
                category={category}
                title={title}
                description={description}
                keywords={keywords}
                features={features}
                showcaseAccent={showcaseAccent}
              />

              <div className="flex flex-wrap items-center gap-2 pt-1 md:gap-2.5">
                <SlantShowcaseLink
                  href={githubUrl}
                  side="left"
                  label="View code"
                  bgClass={GITHUB_SHOWCASE_LINK.bgClass}
                  textClass={GITHUB_SHOWCASE_LINK.textClass}
                  hoverGlow={GITHUB_SHOWCASE_LINK.hoverGlow}
                  icon={
                    <span
                      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-950"
                      aria-hidden
                    >
                      <FaGithub
                        className="size-[22px] text-white"
                        aria-hidden
                      />
                    </span>
                  }
                />
                <SlantShowcaseLink
                  href={liveUrl}
                  side="right"
                  label="Live preview"
                  faceSize="compact-sm"
                  bgClass={showcaseAccent.ctaBgClass}
                  textClass={showcaseAccent.ctaTextClass}
                  hoverGlow={showcaseAccent.ctaHoverGlow}
                  icon={
                    <LuExternalLink
                      className="size-3.5 md:size-4"
                      strokeWidth={2.25}
                      aria-hidden
                    />
                  }
                />
                <button
                  type="button"
                  suppressHydrationWarning
                  onClick={navigateDetails}
                  className="group ml-auto block cursor-pointer duration-200 transition-[filter] hover:[filter:drop-shadow(0_0_18px_var(--showcase-cta-glow))] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-400"
                  style={
                    {
                      ["--showcase-cta-glow"]: showcaseAccent.ctaHoverGlow,
                    } as CSSProperties
                  }
                >
                  <SlantFace
                    side="right"
                    size="compact"
                    icon={
                      <LuArrowRightToLine
                        className="size-3.5 md:size-4"
                        strokeWidth={2.25}
                        aria-hidden
                      />
                    }
                    label="See more"
                    bgClass={showcaseAccent.ctaBgClass}
                    textClass={showcaseAccent.ctaTextClass}
                  />
                </button>
              </div>
            </div>
          </article>
        </div>

        {/* Right */}
        <div
          ref={rightRef}
          data-showcase-right
          role="button"
          tabIndex={0}
          onClick={navigateDetails}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateDetails();
            }
          }}
          onMouseEnter={() => onSideEnter("right")}
          onMouseLeave={() => onSideLeave("right")}
          className="absolute top-1/2 z-[1] hidden w-[var(--showcase-side-w)] -translate-y-1/2 cursor-pointer overflow-hidden rounded-xl will-change-transform lg:block"
          style={{
            ...rightSidePosition,
            aspectRatio: PROJECT_SHOWCASE_CONFIG.SIDE_ASPECT,
          }}
        >
          <div
            data-showcase-zoom-target
            className="relative h-full w-full origin-center will-change-transform"
          >
            <Image
              src={rightMain}
              alt=""
              fill
              sizes="420px"
              className="object-cover"
            />
          </div>
        </div>

        {/* Mobile / tablet blurred backs */}
        <div className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center gap-4 opacity-60 lg:hidden">
          <div
            className="relative aspect-[3/2] w-[32%] max-w-[120px] overflow-hidden rounded-xl"
            style={{ filter: sideBaseFilter }}
          >
            <Image
              src={leftMain}
              alt=""
              fill
              sizes="120px"
              className="object-cover"
            />
          </div>
          <div
            className="relative aspect-[3/2] w-[32%] max-w-[120px] overflow-hidden rounded-xl"
            style={{ filter: sideBaseFilter }}
          >
            <Image
              src={rightMain}
              alt=""
              fill
              sizes="120px"
              className="object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function ShowcaseInfo({
  category,
  title,
  description,
  keywords,
  features,
  showcaseAccent,
}: Pick<
  ProjectShowcaseProps,
  | "category"
  | "title"
  | "description"
  | "keywords"
  | "features"
  | "showcaseAccent"
>) {
  const accent = showcaseAccent ?? DEFAULT_PROJECT_SHOWCASE_ACCENT;
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-6">
      <div className="min-w-0 flex-1 space-y-2.5">
        <p
          className={`font-mono text-[10px] font-bold tracking-[0.2em] uppercase md:text-[11px] ${accent.categoryClass}`}
        >
          {category}
        </p>
        <h3 className="play-regular text-xl font-bold tracking-tight text-zinc-100 md:text-2xl lg:text-[1.65rem]">
          {title}
        </h3>
        <p className="text-base leading-relaxed text-zinc-300 md:text-[1.0625rem] md:leading-[1.65]">
          {description}
        </p>
        {keywords && keywords.length > 0 ? (
          <p className="font-mono text-sm leading-relaxed text-zinc-500 md:text-[0.9375rem]">
            {keywords.map((word, i) => (
              <span key={word}>
                {i > 0 ? (
                  <span className="px-2 text-zinc-600" aria-hidden>
                    ·
                  </span>
                ) : null}
                {word}
              </span>
            ))}
          </p>
        ) : null}
      </div>

      {features && features.length > 0 ? (
        <ul className="w-full shrink-0 border-t border-zinc-200 pt-3 md:w-[42%] md:border-t-0 md:border-l md:pt-0 md:pl-5">
          {features.map((row, i) => (
            <li key={`${row.label}-${i}`}>
              {i > 0 ? (
                <div className="my-2 h-px bg-zinc-300/70" aria-hidden />
              ) : null}
              <p className="font-mono text-[9px] font-bold tracking-[0.16em] text-zinc-500 uppercase">
                {row.label}
              </p>
              <p className="mt-0.5 text-sm font-medium text-zinc-800">
                {row.text}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function SlantShowcaseLink({
  href,
  side,
  label,
  icon,
  bgClass,
  textClass,
  hoverGlow,
  faceSize = "compact",
}: {
  href: string;
  side: "left" | "right";
  label: string;
  icon: ReactNode;
  bgClass: string;
  textClass: string;
  hoverGlow: string;
  faceSize?: "compact" | "compact-sm";
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group block cursor-pointer duration-200 transition-[filter] hover:[filter:drop-shadow(0_0_18px_var(--showcase-link-glow))] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-400"
      style={{ ["--showcase-link-glow"]: hoverGlow } as CSSProperties}
    >
      <SlantFace
        side={side}
        size={faceSize}
        icon={icon}
        label={label}
        bgClass={bgClass}
        textClass={textClass}
      />
    </a>
  );
}

type ProjectRecord = (typeof ProjectData)[number];

function mapProjectToShowcaseProps(
  project: ProjectRecord,
): ProjectShowcaseProps {
  const showcaseAccent =
    project.showcaseAccent ?? DEFAULT_PROJECT_SHOWCASE_ACCENT;
  const titleParts = project.title.split(":");
  const headline =
    titleParts.length > 1 ? titleParts[0].trim() : project.title.trim();
  const category =
    titleParts.length > 1
      ? titleParts.slice(1).join(":").trim().toUpperCase()
      : project.projectName.replace(/-/g, " ").toUpperCase();

  return {
    category,
    title: headline,
    description: project.brief,
    keywords: project.keywords,
    images: [
      `/media/${project.name}1.png`,
      `/media/${project.name}2.png`,
      `/media/${project.name}3.png`,
    ],
    githubUrl: `https://github.com/BROOTBULL/${project.projectName}`,
    liveUrl: project.link,
    detailsHref: `/project/${project.projectName}`,
    accentColor: project.blurColor,
    showcaseAccent,
    backgroundHighlightClass: project.showcaseAccent
      ? showcaseHighlightBlurClass(showcaseAccent)
      : "bg-zinc-700/20",
  };
}

/** Renders one showcase card per entry in ProjectData. */
export function ProjectShowcaseList({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div className={`flex w-full flex-col ${className}`}>
      {ProjectData.map((project, index) => (
        <ProjectShowcase
          key={project.projectName}
          centerPeekImage={
            index === 0 ? "/media/showcase-chess-peek.png" : undefined
          }
          {...mapProjectToShowcaseProps(project)}
        />
      ))}
    </div>
  );
}
