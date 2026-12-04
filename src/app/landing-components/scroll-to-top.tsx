"use client";

import { useEffect, useState } from "react";
import { LuArrowUp } from "react-icons/lu";

export default function ScrollToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > window.innerHeight * 0.85);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={`fixed top-5 right-4 z-[150] transition-all duration-300 md:top-6 md:right-6 ${
        visible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-3 opacity-0"
      }`}
    >
      <button
        type="button"
        aria-label="Scroll back to top"
        suppressHydrationWarning
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="group block cursor-pointer duration-200 hover:drop-shadow-[0_0_18px_rgb(220_38_38_/0.65)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200"
      >
        <span
          style={{
            clipPath: "inset(0 0 0 -22px round 0 8px 8px 0)",
          }}
          className="relative flex h-9 w-10 items-center justify-center pl-1.5 transition-transform duration-200 active:scale-95 md:h-10 md:w-11"
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 -right-2.5 -skew-x-12 rounded-lg bg-red-800"
          />
          <LuArrowUp
            className="relative z-10 size-4 text-zinc-200 transition-transform duration-200 group-hover:-translate-y-0.5 md:size-5"
            strokeWidth={2.75}
            aria-hidden
          />
        </span>
      </button>
    </div>
  );
}
