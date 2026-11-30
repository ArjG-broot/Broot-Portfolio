"use client";
import Projects from "./Projects";
import ProjectsSectionHeader from "./projects-section-header";

export default function MyProjects() {
  return (
    <div className="bg-section-bg relative h-fit w-full pb-20 pt-10">
      <div className="flex h-full w-full flex-col px-20 text-xs">
        <ProjectsSectionHeader />
        <Projects />
      </div>
    </div>
  );
}