// import Projects from "@/app/landing-components/Projects";
import { ProjectShowcaseList } from "@/components/ProjectShowcase";
import Footer from "../landing-components/footer";

export default function MyProjects() {
  return (
    <div className="relative h-fit w-full pt-10">
      <div className="mb-25 flex h-full w-full flex-col px-5 text-xs">
        <div className="flex flex-col">
          <div className="syncopate-regular my-5 w-full border-b-2 border-red-800 text-center text-[40px] text-gray-300 lg:text-[80px]">
            {"MY PROJECTS"}
          </div>
        </div>
        <ProjectShowcaseList />
        {/* <Projects /> */}
      </div>
      <Footer />
    </div>
  );
}
