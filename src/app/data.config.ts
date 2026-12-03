export const ProjectData = [
  {
    projectName: "Broot-Chess",
    name: "chess",
    title: "Broot-Chess : A Multiplayer Chess",
    brief:
      "A full-featured multiplayer chess platform. Play in real time with WebSockets, challenge friends, request undos, offer draws,and explore player profiles with match stats.",
    blurColor: "bg-gray-700/20",
    labelColor: "bg-gray-600/30",
    dropShadow: "drop-shadow-gray-400/10",
    buttonColor:
      "bg-[rgb(10_10_12_/.5)] drop-shadow-[0_0_15px_rgb(190_190_250_/0.1)] group-hover:drop-shadow-[0_0_15px_rgb(190_190_250_/0.5)] border-white/30",
    border: "border-gray-400",
    link: "https://chess.arjbroot.com/",
    keywords: [
      "WebSockets",
      "Real-time Multiplayer",
      "ELO Ranking",
      "Google OAuth",
    ],
    showcaseAccent: {
      categoryClass: "text-zinc-300",
      ctaBgClass: "bg-zinc-300",
      ctaTextClass: "text-zinc-900",
      ctaHoverGlow: "rgb(212 212 216 / 0.7)",
    },
  },
  {
    projectName: "Broot-Portfolio",
    name: "portfolio",
    title: "Broot-Portfolio : My Portfolio website",
    brief:
      "A personal site showcasing my work with a modern UI, customdesign, and interactive sections. Next.js · TailwindCSS · Custom UI Design.",
    blurColor: "bg-red-950/10",
    labelColor: "bg-red-600/10",
    dropShadow: "drop-shadow-red-800/10",
    buttonColor:
      "bg-[rgb(28_8_8)] drop-shadow-[0_0_15px_rgb(250_20_20_/0.2)] group-hover:drop-shadow-[0_0_15px_rgb(250_20_20_/0.5)]  border-red-900/80 ",
    border: "border-red-800/80",
    link: "https://arjbroot.com/",
    keywords: [
      "RAG Pipeline",
      "Semantic Search",
      "Vector Embeddings",
      "Gemini",
    ],
    showcaseAccent: {
      categoryClass: "text-red-500",
      ctaBgClass: "bg-red-700",
      ctaTextClass: "text-white",
      ctaHoverGlow: "rgb(239 68 68 / 0.7)",
    },
  },
  {
    projectName: "Broot-Todo",
    name: "todo",
    title: "Broot-Todo : A Task-Manager + AI Project Generator",
    brief:
      "A task manager with sections, filters, and status tracking — plus an AI tool that suggests new project ideas based on your tasks. Built with Next.js, MongoDB, Zustand, and JWT Auth.",
    blurColor: "bg-indigo-900/10",
    labelColor: "bg-indigo-800/20",
    dropShadow: "drop-shadow-gray-800/30",
    buttonColor:
      "bg-slate-950 drop-shadow-[0_0_15px_rgb(20_20_250_/0.2)] group-hover:drop-shadow-[0_0_15px_rgb(20_20_250_/0.5)] border-indigo-950",
    border: "border-indigo-800/80",
    link: "https://todo.arjbroot.com/",
    keywords: [
      "AI Task Creation",
      "Natural Language",
      "Gemini",
      "CRUD",
    ],
    showcaseAccent: {
      categoryClass: "text-blue-700",
      ctaBgClass: "bg-indigo-800",
      ctaTextClass: "text-white",
      ctaHoverGlow: "rgb(19 68 196 / 0.7)",
    },
  },
];

export const PORTFOLIO_KNOWLEDGE = {
  profile: {
    name: "Arjit Gupta",
    role: "Full-stack web developer",
    focus:
      "Builds real-time apps, UIs, and full-stack products. Designs his own interfaces and turns ideas into working products.",
    availability:
      "Looking for opportunities to learn, grow, and contribute to real-world products.",
  },
  links: {
    site: "https://arjbroot.com/",
    email: "Arjit0228@gmail.com",
    github: "https://github.com/BROOTBULL/",
    linkedin: "https://www.linkedin.com/in/arjit-gupta-5a9601230/",
    x: "https://x.com/ArjBroot",
  },
  skills: {
    frontend: [
      "React",
      "Next.js",
      "Zod",
      "Photoshop",
      "Shadcn",
      "Material UI",
      "GSAP",
      "Framer Motion",
      "Tailwind CSS",
    ],
    backend: [
      "Node.js",
      "Express.js",
      "Prisma ORM",
      "Mongoose",
      "Authentication",
      "WebSockets",
      "MongoDB",
      "PostgreSQL",
      "AWS (S3)",
      "Docker",
      "Vercel",
      "Render",
    ],
    languages: ["Java", "SQL (Postgres)", "JavaScript", "HTML/CSS", "TypeScript"],
    tools: [
      "GitHub",
      "CI/CD",
      "Zustand",
      "JWT Auth",
      "VS Code",
      "Postman",
      "Docker",
      "Figma",
    ],
  },
  projects: ProjectData.map((project) => ({
    name: project.projectName,
    title: project.title,
    brief: project.brief,
    link: project.link,
  })),
  sideProjects: [
    {
      name: "Mini piano games",
      note: "Named on the site as side projects. No link, stack, or further description is provided.",
    },
  ],
  hobbies: ["Gaming", "Sketching", "Graphic designing", "Photoshop"],
};