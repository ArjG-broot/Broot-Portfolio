"use client";
import { useState } from "react";
import ContactMe from "./landing-components/contactMe";
import Footer from "./landing-components/footer";
import Header from "./landing-components/hader";
import Hero from "./landing-components/hero";
import Labels from "./landing-components/lables";
import MyExperience from "./landing-components/MyExperience";
import MyProjects from "./landing-components/MyProjects";
import AboutMe from "./landing-components/aboutMe";
import MySkills from "./landing-components/mySkills";
import Loader from "./landing-components/Loader";
import ScrollToTop from "./landing-components/scroll-to-top";
import {
  dispatchSiteIntroStart,
  SITE_INTRO_CONFIG,
} from "./landing-components/site-intro";

export default function Home() {
  const [loading, setLoading] = useState(true);

  return (
    <div className={`${loading ? "h-screen overflow-y-hidden" : ""} w-screen`}>
      {loading ? (
        <Loader
          onExitComplete={() => {
            setLoading(false);
            window.setTimeout(() => {
              dispatchSiteIntroStart();
            }, SITE_INTRO_CONFIG.START_DELAY_AFTER_COLUMNS * 1000);
          }}
        />
      ) : null}
      <div className="relative z-[120] flex w-full flex-col">
        <Header />
        <Hero />
        {/* <Labels /> */}
        <MyExperience />
        <MyProjects />
        <AboutMe />
        <ContactMe />
        <Footer />
      </div>
      <ScrollToTop />
    </div>
  );
}