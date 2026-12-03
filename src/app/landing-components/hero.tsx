"use client";

import Image from "next/image";
import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import FloatingGeometry from "./FloatingGeometry";
import HeroBackgroundMask from "./hero-background-mask";
import HeroActionButtons from "./hero_action";
import HeroTransition from "./hero-transition";
import {
  SITE_INTRO_CONFIG,
  SITE_INTRO_START_EVENT,
} from "./site-intro";

export default function Hero() {
  const heroRef = useRef<HTMLDivElement>(null);
  const heroImgStageRef = useRef<HTMLDivElement>(null);
  const introPlayedRef = useRef(false);
  const introCtxRef = useRef<gsap.Context | null>(null);

  useEffect(() => {
    const root = heroRef.current;
    const imgStage = heroImgStageRef.current;
    if (!root || !imgStage) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const prepHidden = () => {
      const copy = root.querySelector<HTMLElement>(".hero-text-copy");
      const ctas = root.querySelector<HTMLElement>(".hero-text-ctas");
      const logo = document.querySelector<HTMLElement>(".header-logo");
      const navButtons =
        document.querySelectorAll<HTMLElement>(".header-nav-btn");

      const blurIn = SITE_INTRO_CONFIG.INTRO_BLUR_START;
      gsap.set(imgStage, {
        y: SITE_INTRO_CONFIG.IMG_START_Y,
        opacity: 0,
        filter: blurIn,
        scale: 1,
        transformOrigin: "left bottom",
        force3D: true,
      });
      if (copy) gsap.set(copy, { y: 40, opacity: 0, filter: blurIn });
      if (ctas) gsap.set(ctas, { opacity: 1, visibility: "visible" });
      root.querySelectorAll<HTMLElement>(".hero-cta").forEach((el) => {
        gsap.set(el, {
          y: 36,
          opacity: 0,
          filter: blurIn,
          visibility: "visible",
        });
      });
      const ctaPeek = root.querySelector<HTMLElement>(".hero-cta-peek");
      if (ctaPeek) {
        gsap.set(ctaPeek, {
          y: 28,
          opacity: 0,
          visibility: "visible",
        });
      }
      if (logo) gsap.set(logo, { y: -50, opacity: 0, filter: blurIn });
      if (navButtons.length) {
        gsap.set(navButtons, { y: -20, opacity: 0, filter: blurIn });
      }
    };

    if (!reduced) {
      prepHidden();
    }

    const runIntro = () => {
      if (introPlayedRef.current) return;
      introPlayedRef.current = true;

      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      const copy = root.querySelector<HTMLElement>(".hero-text-copy");
      const ctas = root.querySelector<HTMLElement>(".hero-text-ctas");
      const logo = document.querySelector<HTMLElement>(".header-logo");
      const navButtons =
        document.querySelectorAll<HTMLElement>(".header-nav-btn");

      if (reducedMotion) {
        gsap.set([imgStage, copy, ctas, logo, navButtons], {
          opacity: 1,
          y: 0,
          scale: 1,
          clearProps: "filter",
        });
        gsap.set(root.querySelectorAll(".hero-cta"), {
          opacity: 1,
          y: 0,
          clearProps: "filter",
        });
        const peekReduced = root.querySelector<HTMLElement>(".hero-cta-peek");
        if (peekReduced) {
          gsap.set(peekReduced, { opacity: 1, y: 0 });
        }
        return;
      }

      introCtxRef.current?.revert();

      const ctx = gsap.context(() => {
        prepHidden();

        const blurIn = SITE_INTRO_CONFIG.INTRO_BLUR_START;
        const blurOut = SITE_INTRO_CONFIG.INTRO_BLUR_END;

        const tl = gsap.timeline({
          defaults: { ease: "circ.out" },
          delay: 0,
        });

        tl.to(imgStage, {
          y: 0,
          opacity: 1,
          filter: blurOut,
          duration: SITE_INTRO_CONFIG.IMG_DURATION,
          ease: "power3.out",
        });

        if (logo) {
          tl.fromTo(
            logo,
            { y: -50, opacity: 0, filter: blurIn },
            {
              y: 0,
              opacity: 1,
              filter: blurOut,
              duration: SITE_INTRO_CONFIG.LOGO_DURATION,
              ease: "circ.out",
            },
            `-=${SITE_INTRO_CONFIG.LOGO_OVERLAP_IMG}`,
          );
        }

        if (copy) {
          tl.fromTo(
            copy,
            { y: 40, opacity: 0, filter: blurIn },
            {
              y: 0,
              opacity: 1,
              filter: blurOut,
              duration: SITE_INTRO_CONFIG.COPY_DURATION,
              ease: "circ.out(1.7)",
            },
            `-=${SITE_INTRO_CONFIG.COPY_OVERLAP_LOGO}`,
          );
        }

        const ctaEls = root.querySelectorAll<HTMLElement>(".hero-cta");
        if (ctaEls.length) {
          tl.fromTo(
            ctaEls,
            { y: 36, opacity: 0, filter: blurIn },
            {
              y: 0,
              opacity: 1,
              filter: blurOut,
              duration: SITE_INTRO_CONFIG.CTA_DURATION,
              stagger: 0.18,
              ease: "circ.out",
            },
            ">",
          );
        }

        const ctaPeek = root.querySelector<HTMLElement>(".hero-cta-peek");
        if (ctaPeek) {
          tl.fromTo(
            ctaPeek,
            { y: 28, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.55,
              ease: "circ.out",
            },
            ">",
          );
        }

        if (navButtons.length) {
          tl.fromTo(
            navButtons,
            { y: -20, opacity: 0, filter: blurIn },
            {
              y: 0,
              opacity: 1,
              filter: blurOut,
              duration: SITE_INTRO_CONFIG.NAV_DURATION,
              stagger: 0.3,
              ease: "circ.out",
            },
            ">-=0.1",
          );
        }
      }, root);

      introCtxRef.current = ctx;
    };

    window.addEventListener(SITE_INTRO_START_EVENT, runIntro);
    return () => {
      window.removeEventListener(SITE_INTRO_START_EVENT, runIntro);
      introCtxRef.current?.revert();
    };
  }, []);

  return (
    <div
      ref={heroRef}
      className="relative flex h-[100vh] w-full flex-col overflow-hidden"
    >
      <FloatingGeometry />
      <HeroBackgroundMask />
      <div className="absolute bottom-3 left-4 z-30 flex flex-col items-start gap-0 md:bottom-4 md:left-8 lg:left-13">
        <p className="hero-text-copy mb-5 max-w-sm text-left play-regular text-sm font-bold leading-relaxed text-gray-300 sm:max-w-md md:mb-8 md:max-w-lg md:text-base lg:mb-20 lg:max-w-xl lg:text-xl">
          <span className="font-bold text-zinc-100">Full-stack engineer</span>{" "}
          building interactive web applications,{" "}
          <span className="font-bold text-zinc-100">robust backend systems</span>
          , and{" "}
          <span className="font-bold text-zinc-100">LLM-powered solutions</span>{" "}
          with modern technologies.
        </p>
        <div className="hero-text-ctas mb-8 w-full max-w-sm sm:max-w-md md:mb-10 md:max-w-lg lg:mb-14 lg:max-w-xl [&>div]:mt-0 [&>div]:justify-start">
          <HeroActionButtons />
        </div>
        <div
          ref={heroImgStageRef}
          className="hero-img-stage pointer-events-none mt-2 origin-bottom-left will-change-transform md:mt-3"
        >
          <Image
            src="/media/arjit3.png"
            alt="Arijit"
            width={1024}
            height={209}
            priority
            className="h-auto w-[min(94vw,700px)] md:w-[min(75vw,920px)] lg:w-[min(80vw,1080px)]"
          />
        </div>
      </div>
      <div className="relative mt-20 flex h-[52%] min-[400px]:h-[58%] w-full items-center justify-center md:mt-0 lg:h-full" />
      <HeroTransition sectionRef={heroRef} placement="hero" />
    </div>
  );
}