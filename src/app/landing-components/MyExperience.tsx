"use client";

import { useRef } from "react";
import { ExperienceShowcaseList } from "@/components/ExperienceShowcase";
import ExperienceSectionHeader from "./experience-section-header";
import HeroTransition from "./hero-transition";

export default function MyExperience() {
  const sectionRef = useRef<HTMLDivElement>(null);

  return (
    <div
      id="experience"
      ref={sectionRef}
      className="bg-section-bg relative h-fit w-full pb-20 pt-10"
    >
      <div className="flex h-fit w-full flex-col px-20 text-xs pb-20">
        <ExperienceSectionHeader />
        <ExperienceShowcaseList />
      </div>
      <HeroTransition sectionRef={sectionRef} placement="section-exit" />
    </div>
  );
}
