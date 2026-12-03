"use client";
// import Projects from "./Projects";
import { useRef } from "react";
import { ProjectShowcaseList } from "@/components/ProjectShowcase";
import ProjectsSectionHeader from "./projects-section-header";
import HeroTransition from "./hero-transition";

export default function MyProjects() {
  const sectionRef = useRef<HTMLDivElement>(null);

  return (
    <div
      id="projects"
      ref={sectionRef}
      className="bg-section-bg relative h-fit w-full pb-20 pt-10"
    >
      <div className="flex h-full w-full flex-col px-20 text-xs pb-10">
        <ProjectsSectionHeader />
        <ProjectShowcaseList />
        {/* <Projects /> */}
      </div>
      <HeroTransition sectionRef={sectionRef} placement="section-exit" />
    </div>
  );
}