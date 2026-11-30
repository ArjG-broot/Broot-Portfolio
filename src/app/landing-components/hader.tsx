"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import gsap from "gsap";

export default function Header() {
  const router = useRouter();

  // Refs for animation
  const logoRef = useRef(null);
  const buttonsRef = useRef<HTMLButtonElement[]>([]);

  buttonsRef.current = [];

  const addToRefs = (el: HTMLButtonElement | null) => {
    if (el && !buttonsRef.current.includes(el)) {
      buttonsRef.current.push(el);
    }
  };

  useEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: "circ.out", duration: 0.8 },
      });

      tl.from(logoRef.current, { y: -50, opacity: 0, duration: 1.5, delay: 5.5 });

      tl.from(
        buttonsRef.current,
        { y: -20, opacity: 0, stagger: 0.3, delay: 2 },
        "-=0.4",
      );
    });

    return () => {
      ctx.revert();
    };
  }, []);

  return (
    <div className="h-15 md:h-20 lg:h-24 w-full absolute p-2 overflow-x-clip z-100">
      <div className="relative mt-4 flex h-full w-full items-center justify-between gap-3 px-3 lg:px-10">
        <div className="flex min-w-0 items-center gap-16 md:gap-24 lg:gap-36">
          {/* Logo */}
          <div
            ref={logoRef}
            className="z-100 flex w-fit shrink-0 flex-col justify-center"
          >
            <div className="drop-shadow-[0_0_18px_rgb(220_220_250_/0.3)] h-fit w-full self-center">
              <div
                className="md:h-16 md:w-12 h-11 w-9 bg-gradient-to-b from-white to-gray-400/90 mask"
                style={{
                  WebkitMaskImage: "url('/media/BrootW.png')",
                  maskImage: "url('/media/BrootW.png')",
                }}
              />
            </div>
          </div>

          <nav
            aria-label="Primary"
            className="z-100 flex min-w-0 flex-row items-center gap-5 uppercase tracking-[0.14em] play-regular text-[10px] sm:text-[11px] md:gap-7 md:text-xs lg:gap-9"
          >
            <button
              ref={addToRefs}
              type="button"
              suppressHydrationWarning
              onClick={() => router.push("/MyProjects")}
              className="cursor-pointer font-bold text-zinc-100 transition-colors hover:text-white"
            >
              Projects
            </button>
            <button
              ref={addToRefs}
              type="button"
              suppressHydrationWarning
              onClick={() => router.push("/AboutMe")}
              className="cursor-pointer font-bold text-zinc-100 transition-colors hover:text-white"
            >
              About
            </button>
            <button
              ref={addToRefs}
              type="button"
              suppressHydrationWarning
              onClick={() => {
                if (window.location.pathname === "/") {
                  document
                    .getElementById("contact")
                    ?.scrollIntoView({ behavior: "smooth" });
                  return;
                }
                router.push("/#contact");
              }}
              className="cursor-pointer font-bold text-zinc-100 transition-colors hover:text-white"
            >
              Contacts
            </button>
          </nav>
        </div>

        <p
          className="z-100 hidden shrink-0 items-center gap-2.5 rounded-full border border-zinc-600/40 bg-zinc-900/80 px-3 py-1.5 text-[10px] font-medium leading-snug text-zinc-300 md:inline-flex md:px-4 md:py-2 md:text-[11px] lg:text-xs"
          aria-label="Availability"
        >
          <span
            className="relative flex size-2.5 shrink-0 items-center justify-center md:size-3"
            aria-hidden="true"
          >
            <span className="absolute size-full rounded-full border border-green-500/80 animate-availability-ring" />
            <span className="relative size-1.5 rounded-full bg-green-500 ring-2 ring-green-500/35 md:size-2 md:ring-green-400/40" />
          </span>
          Available for Full-time Developer Roles · Open to Remote
        </p>

        {/* Nav Buttons */}
        {/* <div className="hidden md:flex self-center play-regular flex-row gap-5 lg:gap-8 mr-5 mt-2">
          <button
            ref={addToRefs}
            className="flex flex-col select-none cursor-pointer hover:drop-shadow-[0_0_10px_rgb(220_0_0_/.6)] group text-left"
            onClick={() => router.push("/MyProjects")}
          >
            <div className="bg-linear-to-r group-hover:from-red-800 group-hover:to-red-800 group-hover:via-red-500 from-trasnparent to-trasnparent via-red-500/80 w-23 lg:w-28 h-[1px] duration-300 transition"></div>
            <div className="flex flex-row items-center text-[10px] lg:text-[12px] pl-1 text-gray-300">
              My Projects
              <Image
                height={25}
                width={25}
                alt=""
                src={"/media/redirect.png"}
                className="ml-auto size-5 lg:size-6"
              />
            </div>
            <div className="text-[9px] px-1 text-gray-600">
              {"See all of my projects i have done"}
            </div>
          </button>

          <button
            ref={addToRefs}
            onClick={() => router.push("/AboutMe")}
            className="flex flex-col hover:drop-shadow-[0_0_10px_rgb(220_0_0_/.6)] group cursor-pointer text-left"
          >
            <div className="bg-linear-to-r group-hover:from-red-800 group-hover:to-red-800 group-hover:via-red-500 from-trasnparent to-trasnparent via-red-500/80 w-23 lg:w-28 h-[1px] duration-300 transition"></div>
            <div className="flex flex-row items-center text-[12px] pl-1 text-gray-300">
              About me
              <Image
                height={25}
                width={25}
                alt=""
                src={"/media/redirect.png"}
                className="ml-auto size-5 lg:size-6"
              />
            </div>
            <div className="text-[9px] px-1 text-gray-600">
              {"Learn about what i do"}
            </div>
          </button>

          <button
            ref={addToRefs}
            onClick={() => {
              document
                .getElementById("contact")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
            className="flex flex-col hover:drop-shadow-[0_0_10px_rgb(220_0_0_/.6)] group text-left cursor-pointer"
          >
            <div className="bg-linear-to-r drop-shadow-[0_0_20px_rgb(220_0_0_/1)] group-hover:from-red-800 group-hover:to-red-800 group-hover:via-red-500 from-trasnparent to-trasnparent via-red-500/80 w-23 lg:w-28 h-[1px] duration-300 transition"></div>
            <div className="flex flex-row items-center cursor-pointer text-[12px] pl-1 text-gray-300">
              Contect me
              <Image
                height={25}
                width={25}
                alt=""
                src={"/media/redirect.png"}
                className="ml-auto size-5 lg:size-6"
              />
            </div>
            <div className="text-[9px] px-1 text-gray-600">
              {"Arjit0228@gmail.com"}
            </div>
          </button>
        </div> */}
      </div>
    </div>
  );
}
