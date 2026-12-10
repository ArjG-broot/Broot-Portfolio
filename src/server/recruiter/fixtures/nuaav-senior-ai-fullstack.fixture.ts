/**
 * Nuaav Senior AI-Native Full Stack Engineer JD (test fixture).
 * Used for single-pass extraction acceptance tests and grouped preferred-skill fixtures.
 */

export const NUAAV_JD_TEXT = `
Job Description – Senior AI-Native Full Stack Engineer

Company: Nuaav
Location: India / Remote / Hybrid
Experience: 4–7 Years
Employment Type: Full-time

About the Company
About Nuaav Nuaav is a boutique technology consulting firm specializing in Data Engineering, AI, Cloud, and Product Engineering. We partner with enterprises to build scalable, intelligent, and secure digital solutions that solve complex business challenges.

About the Role
We are looking for a highly skilled Senior AI-Native Full Stack Engineer who is passionate about building intelligent products powered by modern software engineering and Generative AI. This is not a traditional full-stack role. We are looking for engineers who have successfully designed, built, and deployed AI-powered applications in production environments and can combine strong frontend and backend engineering skills with expertise in LLMs, RAG architectures, AI agents, and modern AI development workflows.

You will own the end-to-end development lifecycle, from architecting scalable systems and building intuitive user experiences to integrating advanced AI capabilities and deploying enterprise-grade solutions.

Responsibilities
- Own the end-to-end development lifecycle, from architecting scalable systems and building intuitive user experiences to integrating advanced AI capabilities and deploying enterprise-grade solutions.
- Build and launch production-grade AI-powered applications.
- Design scalable frontend and backend architectures.
- Create intelligent workflows using LLMs, RAG, and AI agents.
- Integrate enterprise systems, APIs, and AI services securely.
- Drive technical decisions and engineering best practices.
- Collaborate closely with product, AI, and business teams to convert ideas into impactful products.
- Leverage AI-first engineering practices to increase development velocity without compromising quality.

Qualifications
- 4+ years of hands-on software engineering experience.

Required Skills
- Strong expertise in React.js, Next.js, TypeScript, and modern frontend development.
- Strong backend development experience in Python and/or Node.js.
- Experience building and deploying AI or Generative AI applications in production.
- Hands-on experience with RAG, vector databases, embeddings, and AI orchestration frameworks.
- Experience with cloud platforms such as AWS or Azure.
- Exposure to AI-native development environments such as Cursor, Claude Code, or GitHub Copilot.
- Strong system design, debugging, and problem-solving skills.
- Ability to independently own projects end-to-end.

Preferred Skills
Full Stack Development
- React.js, Next.js, TypeScript, JavaScript
- HTML5, CSS3, Tailwind CSS
- Python (FastAPI, Django) and/or Node.js (Express, NestJS)
- REST APIs, GraphQL, Microservices
- PostgreSQL, MySQL, MongoDB, Redis
- Event-Driven Architectures
AI & Generative AI Engineering
- OpenAI
- Anthropic Claude
- Open-Source LLMs
- Retrieval-Augmented Generation (RAG)
- Vector Databases (Pinecone, Chroma, Weaviate, pgvector, FAISS)
- LangChain
- LangGraph
- LlamaIndex
- Agentic AI Systems and Multi-Agent Workflows
- Prompt Engineering and Model Evaluation
- AI Guardrails, Monitoring, and Optimization
- Tool Calling and MCP Integrations
Cloud & DevOps
- AWS, Azure, or GCP
- Docker and Containerization
- CI/CD Pipelines
- Serverless Architectures
- Production Monitoring and Observability
- Application Security and Scalability
AI-Native Engineering Practices
- Cursor
- GitHub Copilot
- Claude Code
- MCP-based Development Workflows
- AI-Assisted Testing, Refactoring, and Documentation

Why Join Nuaav?
Build cutting-edge AI-native and Agentic AI solutions. Work directly on enterprise-scale products and platforms. High ownership, minimal bureaucracy, and rapid growth opportunities.

Interested candidates can share their profiles at: candida.dsouza@nuaav.com
`.trim();

/** Representative grouped extraction used for coverage/regression tests (not live LLM output). */
export const NUAAV_GROUPED_PREFERRED_REQUIREMENTS = [
  {
    id: "pref_01",
    originalText:
      "Full Stack Development: React.js, Next.js, TypeScript, JavaScript, HTML5, CSS3, Tailwind CSS",
    name: "Preferred frontend stack",
    category: "technical_skill" as const,
    priority: "preferred" as const,
    importance: "medium" as const,
    experienceYears: null,
    relationship: null,
    presentationGroupId: "pref_fe",
    keywords: [
      "React.js",
      "Next.js",
      "TypeScript",
      "JavaScript",
      "HTML5",
      "CSS3",
      "Tailwind CSS",
    ],
  },
  {
    id: "pref_02",
    originalText:
      "Preferred backend stack: Python (FastAPI, Django) and/or Node.js (Express, NestJS)",
    name: "Preferred backend stack",
    category: "technical_skill" as const,
    priority: "preferred" as const,
    importance: "medium" as const,
    experienceYears: null,
    relationship: { type: "or" as const, members: ["Python", "Node.js"] },
    presentationGroupId: "pref_be",
    keywords: ["Python", "FastAPI", "Django", "Node.js", "Express", "NestJS"],
  },
  {
    id: "pref_03",
    originalText:
      "REST APIs, GraphQL, Microservices, PostgreSQL, MySQL, MongoDB, Redis, and Event-Driven Architectures",
    name: "APIs data and architecture",
    category: "technical_skill" as const,
    priority: "preferred" as const,
    importance: "medium" as const,
    experienceYears: null,
    relationship: null,
    presentationGroupId: "pref_data",
    keywords: [
      "REST APIs",
      "GraphQL",
      "Microservices",
      "PostgreSQL",
      "MySQL",
      "MongoDB",
      "Redis",
      "Event-Driven Architectures",
    ],
  },
  {
    id: "pref_04",
    originalText:
      "AI & Generative AI Engineering: OpenAI, Anthropic Claude, Open-Source LLMs",
    name: "LLM vendors",
    category: "technical_skill" as const,
    priority: "preferred" as const,
    importance: "medium" as const,
    experienceYears: null,
    relationship: null,
    presentationGroupId: "pref_llm",
    keywords: ["OpenAI", "Anthropic Claude", "Open-Source LLMs"],
  },
  {
    id: "pref_05",
    originalText:
      "Retrieval-Augmented Generation (RAG) and vector databases (Pinecone, Chroma, Weaviate, pgvector, FAISS)",
    name: "RAG and vector databases",
    category: "technical_skill" as const,
    priority: "preferred" as const,
    importance: "high" as const,
    experienceYears: null,
    relationship: null,
    presentationGroupId: "pref_rag",
    keywords: [
      "RAG",
      "Retrieval-Augmented Generation",
      "Vector Databases",
      "Pinecone",
      "Chroma",
      "Weaviate",
      "pgvector",
      "FAISS",
    ],
  },
  {
    id: "pref_06",
    originalText:
      "AI orchestration frameworks: LangChain, LangGraph, LlamaIndex",
    name: "AI orchestration frameworks",
    category: "technical_skill" as const,
    priority: "preferred" as const,
    importance: "high" as const,
    experienceYears: null,
    relationship: null,
    presentationGroupId: "pref_orch",
    keywords: ["LangChain", "LangGraph", "LlamaIndex"],
  },
  {
    id: "pref_07",
    originalText: "Agentic AI Systems and Multi-Agent Workflows",
    name: "Agentic systems",
    category: "technical_skill" as const,
    priority: "preferred" as const,
    importance: "medium" as const,
    experienceYears: null,
    relationship: null,
    presentationGroupId: "pref_agents",
    keywords: ["Agentic AI", "Multi-Agent Workflows"],
  },
  {
    id: "pref_08",
    originalText: "Prompt Engineering and Model Evaluation",
    name: "Prompt engineering and evaluation",
    category: "engineering_capability" as const,
    priority: "preferred" as const,
    importance: "medium" as const,
    experienceYears: null,
    relationship: null,
    presentationGroupId: null,
    keywords: ["Prompt Engineering", "Model Evaluation"],
  },
  {
    id: "pref_09",
    originalText: "AI Guardrails, Monitoring, and Optimization",
    name: "Guardrails and monitoring",
    category: "engineering_capability" as const,
    priority: "preferred" as const,
    importance: "medium" as const,
    experienceYears: null,
    relationship: null,
    presentationGroupId: null,
    keywords: ["Guardrails", "Monitoring", "Optimization"],
  },
  {
    id: "pref_10",
    originalText: "Tool Calling and MCP Integrations",
    name: "Tool calling and MCP",
    category: "technical_skill" as const,
    priority: "preferred" as const,
    importance: "medium" as const,
    experienceYears: null,
    relationship: null,
    presentationGroupId: "pref_mcp",
    keywords: ["Tool Calling", "MCP"],
  },
  {
    id: "pref_11",
    originalText:
      "Cloud & DevOps: AWS, Azure, or GCP, Docker and Containerization, CI/CD Pipelines, Serverless Architectures, Production Monitoring and Observability, Application Security and Scalability",
    name: "Cloud and DevOps",
    category: "technical_skill" as const,
    priority: "preferred" as const,
    importance: "medium" as const,
    experienceYears: null,
    relationship: { type: "or" as const, members: ["AWS", "Azure", "GCP"] },
    presentationGroupId: "pref_cloud",
    keywords: [
      "AWS",
      "Azure",
      "GCP",
      "Docker",
      "Containerization",
      "CI/CD",
      "Serverless",
      "Observability",
      "Application Security",
    ],
  },
  {
    id: "pref_12",
    originalText:
      "AI-Native Engineering Practices: Cursor, GitHub Copilot, Claude Code, MCP-based Development Workflows, AI-Assisted Testing, Refactoring, and Documentation",
    name: "AI-native engineering practices",
    category: "technical_skill" as const,
    priority: "preferred" as const,
    importance: "medium" as const,
    experienceYears: null,
    relationship: null,
    presentationGroupId: "pref_tools",
    keywords: [
      "Cursor",
      "GitHub Copilot",
      "Claude Code",
      "MCP-based Development Workflows",
      "AI-Assisted Testing",
    ],
  },
];

/** Preferred Skills list items that must appear in keywords or originalText after extraction. */
export const NUAAV_PREFERRED_KEYWORD_TOPICS = [
  "React.js",
  "Next.js",
  "TypeScript",
  "JavaScript",
  "HTML5",
  "CSS3",
  "Tailwind CSS",
  "FastAPI",
  "Django",
  "NestJS",
  "GraphQL",
  "Microservices",
  "PostgreSQL",
  "MongoDB",
  "Redis",
  "Event-Driven",
  "OpenAI",
  "Anthropic",
  "Open-Source LLM",
  "RAG",
  "Pinecone",
  "LangChain",
  "LangGraph",
  "LlamaIndex",
  "Agentic",
  "Multi-Agent",
  "Prompt Engineering",
  "Model Evaluation",
  "Guardrails",
  "Tool Calling",
  "MCP",
  "AWS",
  "Azure",
  "GCP",
  "Docker",
  "CI/CD",
  "Serverless",
  "Observability",
  "GitHub Copilot",
  "Claude Code",
] as const;
