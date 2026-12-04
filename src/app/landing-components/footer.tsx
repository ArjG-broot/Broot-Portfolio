"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";

gsap.registerPlugin(ScrollTrigger);

type FooterLink = {
  label: string;
  href: string;
  external?: boolean;
};

const navigation: { title: string; links: FooterLink[] }[] = [
  {
    title: "CONNECT",
    links: [
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/in/arjit-gupta-5a9601230/",
        external: true,
      },
      { label: "X / Twitter", href: "https://x.com/ArjBroot", external: true },
      { label: "Email Me", href: "mailto:arjit0228@gmail.com" },
    ],
  },
  {
    title: "PROJECTS",
    links: [
      { label: "Broot Chess", href: "/MyProjects" },
      { label: "Broot Todo", href: "/MyProjects" },
      { label: "Portfolio", href: "/" },
      { label: "GitHub", href: "https://github.com/BROOTBULL", external: true },
    ],
  },
  {
    title: "EXPLORE",
    links: [
      { label: "Home", href: "/" },
      { label: "About Me", href: "/AboutMe" },
      { label: "Experience", href: "/#about" },
      { label: "Projects", href: "/MyProjects" },
      { label: "Contact", href: "/ContactMe" },
    ],
  },
];

function HeaderLogoMark() {
  return (
    <div className="drop-shadow-[0_0_18px_rgb(220_220_250_/0.3)] h-fit w-full self-center">
      <div
        className="mask h-11 w-9 bg-gradient-to-b from-white to-gray-400/90 md:h-16 md:w-12"
        style={{
          WebkitMaskImage: "url('/media/BrootW.png')",
          maskImage: "url('/media/BrootW.png')",
        }}
        aria-hidden
      />
    </div>
  );
}

export default function Footer() {
  const footerRef = useRef<HTMLElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const footer = footerRef.current;
    const image = imageRef.current;
    const logo = logoRef.current;
    if (!footer) return;

    const ctx = gsap.context(() => {
      if (image) {
        gsap.fromTo(
          image,
          {
            autoAlpha: 0,
            scale: 0.75,
            rotateX: -22,
            y: 70,
            filter: "blur(18px)",
            transformPerspective: 1200,
          },
          {
            autoAlpha: 1,
            scale: 1,
            rotateX: 0,
            y: 0,
            filter: "blur(0px)",
            duration: 1.4,
            ease: "power3.out",
            scrollTrigger: {
              trigger: image,
              start: "top 95%",
              toggleActions: "play none none reverse",
            },
          },
        );
      }

      if (logo) {
        gsap.fromTo(
          logo,
          { opacity: 0, y: 15, filter: "blur(8px)" },
          {
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
            duration: 0.8,
            ease: "power2.out",
            scrollTrigger: {
              trigger: footer,
              start: "top 97%",
              toggleActions: "play none none reverse",
            },
          },
        );
      }

      gsap.fromTo(
        ".footer-link-group",
        { opacity: 0, y: 25 },
        {
          opacity: 1,
          y: 0,
          duration: 0.7,
          stagger: 0.12,
          ease: "power2.out",
          scrollTrigger: {
            trigger: footer,
            start: "top 85%",
            toggleActions: "play none none reverse",
          },
        },
      );
    }, footer);

    return () => ctx.revert();
  }, []);

  return (
    <footer
      ref={footerRef}
      className="w-full overflow-hidden text-zinc-300 px-20"
    >
      <div className=" grid w-full grid-cols-1 gap-12 py-12 border-t border-zinc-800/80 lg:grid-cols-[1.5fr_2fr] lg:gap-16 lg:py-16">
        <div className="flex flex-col items-start">
          <div ref={logoRef} className="mb-6">
            <Link href="/" className="inline-block">
              <HeaderLogoMark />
              <span className="sr-only">Arjit Gupta — Home</span>
            </Link>
          </div>

          <p className="play-regular max-w-sm text-base leading-relaxed text-zinc-400 md:text-lg">
            Building things for the web, exploring new ideas, and turning
            problems into meaningful experiences.
          </p>

          <a
            href="mailto:arjit0228@gmail.com"
            className="group mt-8 inline-flex items-center gap-3 border-b border-zinc-700 pb-2 text-sm text-zinc-300 transition-colors duration-300 hover:border-zinc-100 hover:text-zinc-100"
          >
            <span>Let's work together</span>
            <span className="transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1">
              ↗
            </span>
          </a>
        </div>

        <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 text-right">
          {navigation.map((group) => (
            <div key={group.title} className="footer-link-group">
              <p className="play-regular mb-6 text-xs font-semibold tracking-wider text-zinc-500">
                {group.title}
              </p>

              <ul className="flex flex-col items-end gap-4 ">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      target={link.external ? "_blank" : undefined}
                      rel={link.external ? "noopener noreferrer" : undefined}
                      className="footer-link play-regular group relative inline-flex items-center gap-1 text-sm text-zinc-300 transition-colors duration-300 hover:text-white md:text-base"
                    >
                      <span>{link.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="relative px-5 py-10 md:px-10 lg:px-12 ">
        <div className="relative mx-auto h-[220px] w-full max-w-[1450px] md:h-[340px] lg:h-[430px]">
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-[55%] w-full -translate-x-1/2 -translate-y-1/2 rounded-[100%] bg-zinc-600/30  blur-3xl md:h-[90%]"
            aria-hidden
          />
          <div
            ref={imageRef}
            className="relative z-10 h-full w-full"
            style={{
              transformStyle: "preserve-3d",
              perspective: "1200px",
            }}
          >
            <Image
              src="/media/hero.png"
              alt="Arjit Gupta"
              fill
              sizes="(max-width: 768px) 100vw, 90vw"
              className="object-contain object-center scale-[1.8] opacity-65"
            />
          </div>
        </div>
      </div>

      <div className="flex w-full flex-col gap-4 mt-20 mb-10 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
        <p className="play-regular">
          © {new Date().getFullYear()} Arjit Gupta. All rights reserved.
        </p>

        <div className="flex items-center gap-5">
          <a
            href="mailto:arjit0228@gmail.com"
            className="play-regular transition-colors duration-300 hover:text-zinc-100"
          >
            Get in touch
          </a>

          <span className="h-3 w-px bg-zinc-700" />

          <a
            href="https://github.com/BROOTBULL"
            target="_blank"
            rel="noopener noreferrer"
            className="play-regular transition-colors duration-300 hover:text-zinc-100"
          >
            GitHub ↗
          </a>
        </div>
      </div>
    </footer>
  );
}