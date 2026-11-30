"use client";

import Image from "next/image";
import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import FloatingGeometry from "./FloatingGeometry";
import HeroBackgroundMask from "./hero-background-mask";
import HeroActionButtons from "./hero_action";
import HeroTransition from "./hero-transition";

export default function Hero() {
  const heroRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (heroRef.current) {
      const tl = gsap.timeline();

      // Image animation
      tl.fromTo(
        heroRef.current.querySelectorAll(".hero-img"),
        { y: 300, scale: 1.8, opacity: 0, filter: "blur(5px)" },
        {
          y: 0,
          scale: 0.9,
          opacity: 0.9,
          delay: 4.5,
          duration: 1,
          ease: "circ.out",
          filter: "blur(0px)",
        },
      );

      // Blur background animation
      tl.fromTo(
        heroRef.current.querySelectorAll(".hero-blur"),
        { scale: 0.7, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          delay: -0.5,
          duration: 1.5,
          ease: "circ.out",
        },
      );
      tl.fromTo(
        heroRef.current.querySelectorAll(".hero-text"),
        { y: 40, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          delay: 1.5,
          ease: "circ.out(1.7)",
          stagger: 0.2,
          duration: 0.5,
        },
        "-=0.5",
      );
    }
  }, []);

  return (
    <div
      ref={heroRef}
      className="relative flex h-[100vh] w-full flex-col overflow-hidden"
    >
      <FloatingGeometry />
      <HeroBackgroundMask />
      <div className="absolute bottom-3 left-4 z-30 flex flex-col items-start gap-0 md:bottom-4 md:left-8 lg:left-13">
        <p className="hero-text mb-5 max-w-sm text-left play-regular text-sm font-bold leading-relaxed text-gray-300 sm:max-w-md md:mb-8 md:max-w-lg md:text-base lg:mb-20 lg:max-w-xl lg:text-xl">
        <span className="font-bold text-zinc-100">Full-stack engineer</span>{" "} building interactive web applications,<span className="font-bold text-zinc-100">robust backend systems</span>{" "}, and{" "}
          <span className="font-bold text-zinc-100">LLM-powered solutions</span>{" "}
          with modern technologies.
        </p>
        <div className="hero-text mb-8 w-full max-w-sm sm:max-w-md md:mb-10 md:max-w-lg lg:mb-14 lg:max-w-xl [&>div]:mt-0 [&>div]:justify-start">
          <HeroActionButtons />
        </div>
        <Image
          src="/media/arjit3.png"
          alt="Arijit"
          width={1024}
          height={209}
          priority
          className="hero-img pointer-events-none mt-2 h-auto w-[min(94vw,700px)] origin-bottom-left md:mt-3 md:w-[min(75vw,920px)] lg:w-[min(80vw,1080px)]"
        />
      </div>
      <div className="w-full justify-center items-center mt-20 md:mt-0 flex lg:h-full h-[52%] min-[400px]:h-[58%] relative">
        {/* <div className="lg:h-130 h-fit relative w-fit md:px-20 flex flex-col"> */}
          {/* <div className="league-font gap-0.5 absolute sm:top-20 md:top-8 left-3 md:left-10 top-3 lg:top-15 text-[30px] md:text-[50px] text-gray-300/80 h-15 w-40 overflow-clip z-20">
            <span className="hero-text inline-block">H</span>
            <span className="hero-text inline-block">e</span>
            <span className="hero-text inline-block">l</span>
            <span className="hero-text inline-block">l</span>
            <span className="hero-text inline-block">o</span>
            <span className="hero-text inline-block mx-1 text-red-600/70">!</span>
          </div> */}
          {/* <Image
            height={600}
            width={1000}
            src="/media/hero.png"
            alt="profile image"
            priority
            className="scale-90 z-10 hero-img w-[1400px]"
          /> */}

          {/* <div className="h-[90%] w-full inset-0 absolute bg-gray-400/10 mt-8 blur-2xl md:blur-3xl rounded-full hero-blur"></div> */}
        {/* </div> */}
      </div>
      {/* <div className="flex h-40 w-full justify-between items-center flex-col md:flex-row p-2 lg:px-13">
        <Info />
        <Buttons />
      </div> */}
      <HeroTransition heroRef={heroRef} />
    </div>
  );
}
