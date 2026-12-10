"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import TextareaAutosize from "react-textarea-autosize";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  LuArrowRightToLine,
  LuMail,
  LuArrowUpRight,
  LuSend,
  LuPhoneIncoming,
} from "react-icons/lu";
import { SlantFace } from "./hero_action";
import WaveBase from "./wave-base";

gsap.registerPlugin(ScrollTrigger);

const SCROLL_START = "top 80%";
const SCROLL_TOGGLE = "play none none reverse" as const;
const DIVIDER_DURATION = 0.72;
const META_DURATION = 0.42;
const META_STAGGER = 0.08;
const HEADER_COPY_DURATION = 0.75;
const HEADER_COPY_STAGGER = 0.12;

export default function ContactMe() {
  const rootRef = useRef<HTMLElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const metaRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const botRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const divider = dividerRef.current;
    if (!root || !divider) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const meta = metaRef.current;
    const metaItems = meta?.querySelectorAll("[data-anim-meta]");
    const headerCopy = contentRef.current?.querySelectorAll(
      "[data-contact-header]",
    );
    const leftItems = contentRef.current?.querySelectorAll(
      "[data-contact-reveal]",
    );
    const formItems = formRef.current?.querySelectorAll("[data-form-reveal]");
    const bot = botRef.current;
    const line = lineRef.current;

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set(divider, { scaleX: 1 });
        if (metaItems?.length) {
          gsap.set(metaItems, { opacity: 1, y: 0 });
        }
        if (headerCopy?.length) {
          gsap.set(headerCopy, {
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
          });
        }
        if (leftItems?.length) {
          gsap.set(leftItems, {
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
          });
        }
        if (formItems?.length) {
          gsap.set(formItems, { opacity: 1, y: 0 });
        }
        if (bot) {
          gsap.set(bot, { opacity: 1, y: 0 });
        }
        if (line) {
          gsap.set(line, { scaleY: 1 });
        }
        return;
      }

      gsap.set(divider, {
        scaleX: 0,
        transformOrigin: "center center",
      });
      if (metaItems?.length) {
        gsap.set(metaItems, { opacity: 0, y: 12 });
      }
      if (headerCopy?.length) {
        gsap.set(headerCopy, {
          opacity: 0,
          y: 25,
          filter: "blur(6px)",
        });
      }
      if (leftItems?.length) {
        gsap.set(leftItems, {
          opacity: 0,
          y: 25,
          filter: "blur(6px)",
        });
      }
      if (formItems?.length) {
        gsap.set(formItems, {
          opacity: 0,
          y: 20,
        });
      }
      if (bot) {
        gsap.set(bot, {
          opacity: 0,
          y: 28,
        });
      }
      if (line) {
        gsap.set(line, {
          scaleY: 0,
          transformOrigin: "top center",
        });
      }

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: SCROLL_START,
          toggleActions: SCROLL_TOGGLE,
        },
        defaults: { ease: "power3.out" },
      });

      tl.to(divider, {
        scaleX: 1,
        duration: DIVIDER_DURATION,
        ease: "power2.inOut",
      });

      tl.to(
        metaItems || [],
        {
          opacity: 1,
          y: 0,
          duration: META_DURATION,
          stagger: META_STAGGER,
        },
        ">",
      );

      tl.to(
        headerCopy || [],
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration: HEADER_COPY_DURATION,
          stagger: HEADER_COPY_STAGGER,
        },
        ">",
      );

      tl.to(
        leftItems || [],
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration: HEADER_COPY_DURATION,
          stagger: HEADER_COPY_STAGGER,
        },
        "-=0.35",
      );

      tl.to(
        formItems || [],
        {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.1,
        },
        "-=0.5",
      );

      if (bot) {
        tl.to(
          bot,
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            ease: "power3.out",
          },
          ">",
        );
      }

      if (line) {
        tl.to(
          line,
          {
            scaleY: 1,
            duration: 1.5,
            ease: "power2.out",
          },
          ">",
        );
      }
    }, root);

    return () => ctx.revert();
  }, []);

  const inputClass =
    "play-regular w-full bg-transparent py-4 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none border-b border-white/[0.16] transition-colors duration-300 focus:border-zinc-100";

  const labelClass =
    "play-regular mb-2 block text-sm font-semibold text-zinc-200";

  return (
    <section
      ref={rootRef}
      id="contact"
      className="relative w-full overflow-hidden pb-20 text-zinc-100 px-20 lg:pb-28 pt-20"
    >
      <div className="w-full">
        <div
          ref={dividerRef}
          className="h-px w-full origin-center scale-x-0 bg-white/[0.12]"
          aria-hidden
        />

        <div
          ref={metaRef}
          className="mt-5 flex items-center justify-between gap-4"
        >
          <span
            data-anim-meta
            className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-100 opacity-0 sm:text-xs"
          >
            <LuSend className="size-3.5 text-red-800" aria-hidden />
            GET IN TOUCH
          </span>

          <span
            data-anim-meta
            className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-100 opacity-0 sm:text-xs"
          >
            @BROOTBULL
          </span>
        </div>

        <div className="grid grid-cols-1 gap-14 pt-14 md:pt-20 lg:grid-cols-2 lg:gap-16 lg:py-30">
          <div ref={contentRef} className="flex flex-col items-start">
            <h2
              data-contact-header
              className="play-regular max-w-xl text-[clamp(2.7rem,5.5vw,5.25rem)] font-bold leading-[1.04] tracking-[-0.045em] text-zinc-100 opacity-0"
            >
              Let's build something{" "}
              <span className="text-zinc-500">meaningful.</span>
            </h2>

            <p
              data-contact-header
              className="play-regular mt-6 max-w-lg text-base leading-relaxed text-zinc-400 opacity-0 md:text-lg"
            >
              Have an opportunity, an interesting idea, or just want to talk
              about development? I'm always open to connecting with people
              building interesting things.
            </p>

            <div data-contact-reveal className=" flex flex-col gap-2 opacity-0 mt-24">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                REACH ME DIRECTLY
              </span>
              <div className="flex flex-row gap-2">
              <a
                href="mailto:arjit0228@gmail.com"
                className="group play-regular mt-2 inline-flex items-center gap-3 text-base text-zinc-200 transition-colors hover:text-white md:text-lg"
              >
                <LuMail className="size-4 text-red-800" />
                arjit0228@gmail.com
                <LuArrowUpRight className="size-4 opacity-0 transition-all duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:opacity-100" />
              </a>
              <a
                href="tel:+918840714968"
                className="group play-regular mt-2 inline-flex items-center gap-3 text-base text-zinc-200 transition-colors hover:text-white md:text-lg"
              >
                <LuPhoneIncoming className="size-4 text-red-800" />
                +91 8840714968
                <LuArrowUpRight className="size-4 opacity-0 transition-all duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:opacity-100" />
              </a>
              </div>
            </div>

            {/* <div
              data-contact-reveal
              className="mt-12 flex flex-wrap items-center gap-3 opacity-0"
            >
              {[
                {
                  label: "LinkedIn",
                  href: "https://www.linkedin.com/in/arjit-gupta-5a9601230/",
                },
                {
                  label: "GitHub",
                  href: "https://github.com/BROOTBULL",
                },
                {
                  label: "X / Twitter",
                  href: "https://x.com/ArjBroot",
                },
              ].map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group play-regular inline-flex items-center gap-2 border border-white/[0.12] px-4 py-2.5 text-xs text-zinc-400 transition-all duration-300 hover:border-white/40 hover:bg-white/[0.04] hover:text-zinc-100"
                >
                  {item.label}
                  <LuArrowUpRight className="size-3 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </a>
              ))}
            </div> */}
          </div>

          <form
            ref={formRef}
            action="https://formspree.io/f/xkgvdkaq"
            method="POST"
            className="flex w-full flex-col"
          >
            <input
              type="hidden"
              name="_subject"
              value="New Portfolio Contact"
            />

            <div data-form-reveal className="mb-8 opacity-0">
              <label htmlFor="contact-name" className={labelClass}>
                Name <span className="text-red-800">*</span>
              </label>
              <input
                id="contact-name"
                type="text"
                name="name"
                placeholder="Your full name"
                autoComplete="name"
                required
                suppressHydrationWarning
                className={inputClass}
              />
            </div>

            <div data-form-reveal className="mb-8 opacity-0">
              <label htmlFor="contact-email" className={labelClass}>
                Email <span className="text-red-800">*</span>
              </label>
              <input
                id="contact-email"
                type="email"
                name="email"
                placeholder="Your email address"
                autoComplete="email"
                required
                suppressHydrationWarning
                className={inputClass}
              />
            </div>

            <div data-form-reveal className="mb-10 opacity-0">
              <label htmlFor="contact-message" className={labelClass}>
                Message <span className="text-red-800">*</span>
              </label>
              <TextareaAutosize
                id="contact-message"
                name="message"
                placeholder="Tell me a little about what you have in mind..."
                minRows={2}
                maxRows={6}
                required
                className={`${inputClass} min-h-24 resize-none`}
              />
            </div>

            <div
              data-form-reveal
              className="mt-24 flex items-center justify-start opacity-0"
            >
              <div className="relative inline-block">
                <div
                  ref={botRef}
                  className="pointer-events-none absolute -top-[50px] left-25 z-10 w-36 opacity-0 sm:-top-[97px] sm:w-54"
                >
                  <Image
                    src="/media/contactBot.png"
                    alt="Fishing robot illustration"
                    width={1024}
                    height={512}
                    className="h-auto w-full object-contain"
                  />
                  <span
                    ref={lineRef}
                    aria-hidden
                    className="absolute right-[4%] top-[6%] h-screen w-px origin-top scale-y-0 bg-gradient-to-b from-zinc-300/60 via-zinc-400/35 to-transparent"
                  />
                </div>

                <button
                  ref={buttonRef}
                  type="submit"
                  suppressHydrationWarning
                  className="group relative z-10 block cursor-pointer transition-all duration-300 hover:drop-shadow-[0_0_16px_rgb(153_27_27_/_0.45)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200"
                >
                  <SlantFace
                    side="right"
                    icon={
                      <LuArrowRightToLine
                        className="size-4 md:size-[1.125rem]"
                        strokeWidth={2.25}
                      />
                    }
                    label="Send message"
                    bgClass="bg-red-800"
                    textClass="text-zinc-100"
                  />
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
      <WaveBase />
    </section>
  );
}