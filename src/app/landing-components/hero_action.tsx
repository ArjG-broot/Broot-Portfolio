"use client";
import Image from "next/image";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { LuSend, LuFileText } from "react-icons/lu";

/*
  How the shape works:
  - Each button's background is a rounded rectangle that is skewed (-skew-x-12),
    so the diagonal edge gets rounded corners too.
  - The skewed background is made wider than the button, then clipped on the
    OUTER side only (clip-path inset + round), which gives a straight edge with
    its own rounded corners there. The inner (diagonal) side is left unclipped.
  Change RADIUS to make the corners rounder or sharper (keep it in sync with
  the `rounded-lg` class on the background layers, which is 8px).
*/
const RADIUS = "8px";

/* Left button: clip the left side, let the skewed right side show. */
const leftClip: CSSProperties = {
  clipPath: `inset(0 -22px 0 0 round ${RADIUS} 0 0 ${RADIUS})`,
};
/* Right button: clip the right side, let the skewed left side show. */
const rightClip: CSSProperties = {
  clipPath: `inset(0 0 0 -22px round 0 ${RADIUS} ${RADIUS} 0)`,
};

type SlantFaceProps = {
  side: "left" | "right";
  icon?: ReactNode;
  label: string;
  bgClass: string;
  textClass: string;
  /** Shorter slant for dense rows (e.g. project card CTAs). */
  size?: "default" | "compact" | "compact-sm";
};

export function SlantFace({
  side,
  icon,
  label,
  bgClass,
  textClass,
  size = "default",
}: SlantFaceProps) {
  const isLeft = side === "left";
  const compactSm = size === "compact-sm";
  const compact = size === "compact" || compactSm;
  return (
    <span
      style={isLeft ? leftClip : rightClip}
      className={`relative flex items-center transition-transform duration-200 active:scale-95 ${
        compactSm
          ? `h-9 md:h-10 ${
              isLeft
                ? "pl-3 pr-3.5 md:pl-3.5 md:pr-4"
                : "pl-3.5 pr-3 md:pl-4 md:pr-3.5"
            }`
          : compact
            ? `h-10 md:h-11 ${
                isLeft
                  ? "pl-3.5 pr-4 md:pl-4 md:pr-5"
                  : "pl-4 pr-3.5 md:pl-5 md:pr-4"
              }`
            : `h-10 md:h-12 lg:h-[3.35rem] ${
              isLeft
                ? "pl-4 pr-5 md:pl-5 md:pr-7 lg:pr-8"
                : "pl-5 pr-4 md:pl-7 md:pr-5 lg:pl-8"
            }`
      }`}
    >
      {/* Skewed rounded background (extends past the clipped outer edge) */}
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 -skew-x-12 rounded-lg ${
          isLeft
            ? compact
              ? compactSm
                ? "-left-2.5 right-0"
                : "-left-3 right-0"
              : "-left-4 right-0"
            : compact
              ? compactSm
                ? "left-0 -right-2.5"
                : "left-0 -right-3"
              : "left-0 -right-4"
        } ${bgClass}`}
      />
      {/* Icon + text together, same color */}
      <span
        className={`relative z-10 flex items-center gap-1.5 font-mono font-bold uppercase tracking-wide whitespace-nowrap md:gap-2 ${
          compactSm
            ? "text-[10.5px] md:text-[11px]"
            : compact
              ? "text-[11px] md:text-xs"
              : "text-xs md:text-sm"
        } ${textClass}`}
      >
        {icon ? (
          <span className="transition-transform duration-200 group-hover:translate-x-0.5">
            {icon}
          </span>
        ) : null}
        {label ? <span>{label}</span> : null}
      </span>
    </span>
  );
}

type SlantSplitCtaProps = {
  label: string;
  icon: ReactNode;
  href?: string;
  onClick?: () => void;
  className?: string;
};

/** White slanted icon + label pair (e.g. section CTAs). */
export function SlantSplitCta({
  label,
  icon,
  href,
  onClick,
  className = "",
}: SlantSplitCtaProps) {
  const faceClass = "bg-zinc-300/90";
  const textClass = "text-zinc-900";
  const inner = (
    <span
      className={`inline-flex items-center gap-1.5 md:gap-2 ${className}`}
    >
      <SlantFace
        side="left"
        icon={icon}
        label=""
        bgClass={faceClass}
        textClass={textClass}
      />
      <SlantFace
        side="right"
        label={label}
        bgClass={faceClass}
        textClass={textClass}
      />
    </span>
  );

  const wrapClass =
    "group block cursor-pointer duration-200 hover:drop-shadow-[0_0_18px_rgb(228_228_231_/0.4)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200";

  if (href) {
    return (
      <a href={href} className={wrapClass} rel="noopener noreferrer">
        {inner}
      </a>
    );
  }

  return (
    <button
      type="button"
      suppressHydrationWarning
      onClick={onClick}
      className={wrapClass}
    >
      {inner}
    </button>
  );
}

export default function Buttons() {
  const buttonsRef = useRef<HTMLDivElement[]>([]);

  const addToRefs = (el: HTMLDivElement | null) => {
    if (el && !buttonsRef.current.includes(el)) {
      buttonsRef.current.push(el);
    }
  };

  /* gap-1.5 = the width of the diagonal strip between the two buttons. */
  return (
    <div className="relative mt-5 flex h-full w-fit items-center justify-center gap-2 md:justify-end md:gap-2.5">
      <div className="pointer-events-none absolute bottom-full left-1/2 z-20 -translate-x-1/2 translate-y-3">
        <div className="hero-cta-peek opacity-0">
          <Image
            src="/media/hero-cta-peek.png"
            alt=""
            width={320}
            height={260}
            priority
            aria-hidden
            className="h-[4.5rem] w-auto object-contain object-bottom md:h-[5.25rem] lg:h-24"
          />
        </div>
      </div>

      {/* View Resume */}
      <div ref={addToRefs} className="hero-cta relative z-30">
        <button
          type="button"
          suppressHydrationWarning
          onClick={() =>
            window.open("/Resume", "_blank", "noopener,noreferrer")
          }
          className="group block cursor-pointer duration-200 hover:drop-shadow-[0_0_18px_rgb(228_228_231_/0.4)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200"
        >
          <SlantFace
            side="left"
            icon={
              <LuFileText
                className="size-4 md:size-[1.125rem]"
                strokeWidth={2.25}
                aria-hidden
              />
            }
            label="View resume"
            bgClass="bg-zinc-300/90"
            textClass="text-zinc-900"
          />
        </button>
      </div>

      {/* Let's Connect */}
      <div ref={addToRefs} className="hero-cta relative z-30">
        <button
          type="button"
          suppressHydrationWarning
          onClick={() => {
            document
              .getElementById("contact")
              ?.scrollIntoView({ behavior: "smooth" });
          }}
          className="group block cursor-pointer duration-200 hover:drop-shadow-[0_0_18px_rgb(220_38_38_/0.65)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200"
        >
          <SlantFace
            side="right"
            icon={
              <LuSend
                className="size-4 md:size-[1.125rem]"
                strokeWidth={2.25}
                aria-hidden
              />
            }
            label="Let's connect"
            bgClass="bg-red-800"
            textClass="text-zinc-200"
          />
        </button>
      </div>
    </div>
  );
}