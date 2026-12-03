import type { Metadata } from "next";
import Header from "../landing-components/hader";
import Footer from "../landing-components/footer";
import ResumeViewer from "./resume-viewer";

export const metadata: Metadata = {
  title: "Resume — Broot Portfolio",
  description: "View or download Arjit Gupta's resume.",
};

export default function ResumePage() {
  return (
    <div className="relative min-h-screen w-full bg-section-bg">
      <ResumeViewer />
      <Footer />
    </div>
  );
}