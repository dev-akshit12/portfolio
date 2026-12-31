export const EMAIL = "akshitkohli90@gmail.com";
export const RESUME_URL = "/Akshit_Kohli_Resume.pdf";
export const SITE_URL = "https://www.dev-akshit.com";
export const GITHUB_URL = "https://github.com/dev-akshit12";
export const LINKEDIN_URL = "https://www.linkedin.com/in/akshit-kohli-83b342250/";

/**
 * Access key from https://web3forms.com, which emails the contact form to you.
 * It is meant to be public. While it is empty, the form hands the message to the visitor's own mail app.
 */
export const FORM_KEY = "de1ba895-3eeb-47c0-a3e6-86eff12b615b";

export const NAV_LINKS = [
  { label: "About", href: "#about" },
  { label: "Services", href: "#services" },
  { label: "Projects", href: "#projects" },
  { label: "Resume", href: RESUME_URL },
];

export const HERO_ROLE = "Python full stack developer";

export const HERO_MESSAGE =
  "Thanks for stopping by. I build web apps, the part you see and the part you don't. Got an idea? Tell me about it.";

/** Opens the contact form with this topic picked. The other links are in the navbar. */
export const HERO_BUTTON = { label: "Contact me", topic: "a web app" };

/** Told in the hero while scrolling. */
export const ABOUT = [
  {
    lead: "I'm a Python developer who likes the whole stack.",
    detail: "Django at the back, Next.js at the front.",
  },
  {
    lead: "At Craw Cyber Security I work as a full stack developer.",
    detail: "On a learning platform, threat detection and data loss prevention.",
  },
  {
    lead: "On my own I've built an encrypted chat and a multiplayer drawing game.",
    detail: "You can play with both further down.",
  },
];

export const HISTORY = [
  { when: "2025 to now", what: "Python full stack developer", where: "Craw Cyber Security" },
  { when: "2026 to 2028", what: "MCA, online", where: "Jamia Hamdard" },
  { when: "2021 to 2024", what: "BCA", where: "PDM University" },
  { when: "2021", what: "Finished school in the arts stream", where: "Then switched to tech" },
];

/** Each one completes the sentence "I can ...". */
export const SERVICES = [
  {
    name: "build you a web app",
    detail: "The whole thing: the pages, the API behind them and the server it runs on.",
  },
  {
    name: "sort out your backend",
    detail: "Python APIs on PostgreSQL, with Celery for the jobs too slow to wait for.",
  },
  {
    name: "help secure your product",
    detail: "Threat detection and data loss prevention at work, encrypted chat on my own time.",
  },
  {
    name: "work in other languages",
    detail: "Java, C++ and Rust too, alongside Python and TypeScript.",
  },
  {
    name: "redesign your site",
    detail: "Quick to load and easy to use on a phone. You're looking at one.",
  },
];

export const TOOLS = [
  "Python",
  "TypeScript",
  "Django",
  "Next.js",
  "PostgreSQL",
  "Git",
  "Kubernetes",
  "AWS",
];

export const WORK = [
  {
    name: "CrackTheLab",
    detail: "A cybersecurity learning platform with 50+ live CTF challenges, built by a team of five. I work on the Django backend, the Next.js frontend and the challenges, which run in isolated containers.",
  },
  {
    name: "DLP",
    detail: "Data loss prevention, which stops private files from leaving a company. I write backend services for it.",
  },
  {
    name: "ShieldXDR",
    detail: "A threat detection product that monitors 500+ endpoints. I work on the backend here too.",
  },
];

export const DEMO_TOPIC = "a live demo";
export const TOPICS = ["a web app", "an API", "a redesign", DEMO_TOPIC, "a job", "something else"];

export const FOOTER_LINKS = [
  { label: EMAIL, href: `mailto:${EMAIL}` },
  { label: "+91 92139 45077", href: "tel:+919213945077" },
  { label: "GitHub", href: GITHUB_URL },
  { label: "LinkedIn", href: LINKEDIN_URL },
  { label: "Resume", href: RESUME_URL },
];
