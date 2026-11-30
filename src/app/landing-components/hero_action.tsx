"use client";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import gsap from "gsap";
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
};

export function SlantFace({
  side,
  icon,
  label,
  bgClass,
  textClass,
}: SlantFaceProps) {
  const isLeft = side === "left";
  return (
    <span
      style={isLeft ? leftClip : rightClip}
      className={`relative flex h-10 items-center transition-transform duration-200 active:scale-95 md:h-12 lg:h-[3.35rem] ${
        isLeft ? "pl-4 pr-5 md:pl-5 md:pr-7 lg:pr-8" : "pl-5 pr-4 md:pl-7 md:pr-5 lg:pl-8"
      }`}
    >
      {/* Skewed rounded background (extends past the clipped outer edge) */}
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 -skew-x-12 rounded-lg ${
          isLeft ? "-left-4 right-0" : "left-0 -right-4"
        } ${bgClass}`}
      />
      {/* Icon + text together, same color */}
      <span
        className={`relative z-10 flex items-center gap-2 font-mono font-bold uppercase tracking-wide whitespace-nowrap text-xs md:text-sm ${textClass}`}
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

  useEffect(() => {
    if (buttonsRef.current.length > 0) {
      gsap.fromTo(
        buttonsRef.current,
        { y: 30, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.2,
          delay: 6.5,
          stagger: -0.3,
          ease: "circ.out",
        },
      );
    }
  }, []);

  /* gap-1.5 = the width of the diagonal strip between the two buttons. */
  return (
    <div className="h-full w-fit flex items-center justify-center gap-2 md:justify-end md:gap-2.5 mt-5">
      {/* View Resume */}
      <div ref={addToRefs}>
        <a
          href="/ArjitGupta_Resume.pdf"
          download="ArjitGupta_Resume.pdf"
          rel="noopener noreferrer"
          className="group block cursor-pointer duration-200 hover:drop-shadow-[0_0_18px_rgb(228_228_231_/0.4)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200"
        >
          <SlantFace
            side="left"
            icon={<LuFileText className="size-4 md:size-[1.125rem]" strokeWidth={2.25} aria-hidden="true" />}
            label="View resume"
            bgClass="bg-zinc-300/90"
            textClass="text-zinc-900"
          />
        </a>
      </div>

      {/* Let's Connect */}
      <div ref={addToRefs}>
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
            icon={<LuSend className="size-4 md:size-[1.125rem]" strokeWidth={2.25} aria-hidden="true" />}
            label="Let's connect"
            bgClass="bg-red-800"
            textClass="text-zinc-200"
          />
        </button>
      </div>
    </div>
  );
}