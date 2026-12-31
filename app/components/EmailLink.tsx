"use client";

import type { MouseEvent, ReactNode } from "react";
import { mailLinks } from "./mailLinks";

const { gmail, mailApp } = mailLinks("Hi Akshit");

/**
 * Opens a new mail to Akshit with one click. Phones have a mail app for that. Many computers have none set up,
 * and an ordinary mail link does nothing there, so they get Gmail in a new tab.
 */
export default function EmailLink({ className, children }: { className?: string; children: ReactNode }) {
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      event.preventDefault();
      window.open(gmail, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <a className={className} href={mailApp} onClick={open}>
      {children}
    </a>
  );
}
