
"use client";

import Link from "next/link";
import { LuArrowLeft, LuDownload } from "react-icons/lu";
import { SlantFace } from "../landing-components/hero_action";

export const RESUME_PDF_PATH = "/ArjitGupta_Resume.pdf";

export default function ResumeViewer() {
  return (
    <section className="relative w-full px-5 pb-16 pt-28 text-zinc-100 md:px-12 lg:px-20 lg:pt-10">
      <div className="flex w-full flex-col gap-10">

        {/* Header */}
        <header className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link
              href="/"
              className="play-regular mb-8 inline-flex items-center gap-2 text-sm text-zinc-400 transition-colors hover:text-zinc-100"
            >
              <LuArrowLeft className="size-4" />
              Back to home
            </Link>

            <h1 className="play-regular text-[clamp(2rem,4vw,3.25rem)] font-bold tracking-tight text-zinc-100">
              Resume
            </h1>

            <p className="play-regular mt-2 text-sm text-zinc-400 md:text-base">
              My experience, skills, and projects.
            </p>
          </div>

          {/* Download button */}
          <a
            href={RESUME_PDF_PATH}
            download="ArjitGupta_Resume.pdf"
            className="group block w-fit cursor-pointer duration-200 hover:drop-shadow-[0_0_18px_rgb(228_228_231_/0.4)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200"
          >
            <SlantFace
              side="right"
              icon={
                <LuDownload
                  className="size-4 md:size-[1.125rem]"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
              }
              label="Download Resume"
              bgClass="bg-red-700/90"
              textClass="text-zinc-100"
            />
          </a>
        </header>

        {/* Centered PDF */}
        <div className="flex w-full justify-center ">
          <div className="w-full max-w-[210mm] overflow-hidden bg-white shadow-[0_10px_60px_rgb(0_0_0_/_0.35)] rounded-3xl">
            <iframe
              title="Arjit Gupta Resume"
              src={`${RESUME_PDF_PATH}#toolbar=0&navpanes=0&view=FitH`}
              className="block h-[1100px] w-full border-0 !bg-white"
            />
          </div>
        </div>

      </div>
    </section>
  );
}
