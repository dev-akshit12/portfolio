import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import type { ReactNode } from "react";
import ServiceWorkerRegistration from "./components/ServiceWorkerRegistration";
import { GITHUB_URL, HERO_ROLE, LINKEDIN_URL, SITE_URL } from "./content";
import "./globals.css";

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-inter-tight",
});

const TITLE = "Akshit Kohli | Python Full Stack Developer";
const DESCRIPTION =
  "Akshit Kohli is a Python full stack developer in Delhi. He builds complete web apps with Django and Next.js.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  // The preview shown when the link is shared. Its image is opengraph-image.jpg in this folder.
  openGraph: { type: "website", url: "/", siteName: "Akshit Kohli", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
};

/** Tells search engines who this page is about. */
const PERSON = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Akshit Kohli",
  jobTitle: HERO_ROLE,
  url: SITE_URL,
  image: `${SITE_URL}/images/portfolio_pic.jpg`,
  worksFor: { "@type": "Organization", name: "Craw Cyber Security" },
  address: { "@type": "PostalAddress", addressLocality: "Delhi", addressCountry: "IN" },
  sameAs: [GITHUB_URL, LINKEDIN_URL],
};

export const viewport: Viewport = {
  themeColor: "#8c0020",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={interTight.variable} data-scroll-behavior="smooth">
      {/* Browser extensions such as ColorZilla add attributes to the body before React starts. */}
      <body suppressHydrationWarning>
        <ServiceWorkerRegistration />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON) }} />
        {children}
      </body>
    </html>
  );
}
