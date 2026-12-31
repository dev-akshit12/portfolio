"use client";

import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { FORM_KEY, TOPICS } from "../content";
import styles from "./ContactForm.module.css";
import { mailLinks } from "./mailLinks";

type Status = "writing" | "sending" | "unsent";

/** Sends the message through Web3Forms. Throws when it could not be delivered. */
async function send(data: FormData) {
  if (!FORM_KEY) {
    throw new Error("No form key set");
  }

  data.set("access_key", FORM_KEY);
  data.set("subject", `Portfolio: ${data.get("name")} wants to talk about ${data.get("topic")}`);
  data.set("from_name", "Portfolio contact form");

  const response = await fetch("https://api.web3forms.com/submit", {
    method: "POST",
    body: data,
    headers: { Accept: "application/json" },
  });
  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.success) {
    throw new Error(result?.message ?? "Unable to send");
  }
}

/** The same message, ready to send from the visitor's own mail. */
function draftLinks(data: FormData) {
  return mailLinks(
    `Let's talk about ${data.get("topic")}`,
    `Hi Akshit,\n\n${data.get("message")}\n\n${data.get("name")}\n${data.get("email")}`,
  );
}

/** Text input that grows with its content, so it can sit inside a sentence. */
function InlineInput({ name, type, label, placeholder }: Record<"name" | "type" | "label" | "placeholder", string>) {
  const [value, setValue] = useState("");

  return (
    <span className={styles.inline} data-value={value || placeholder}>
      <input
        name={name}
        type={type}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        autoComplete={name}
        size={1}
        required
      />
    </span>
  );
}

type ContactFormProps = {
  topic: string;
  onClose: () => void;
};

export default function ContactForm({ topic, onClose }: ContactFormProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<Status>("writing");
  const [sentBy, setSentBy] = useState("");
  const [drafts, setDrafts] = useState({ gmail: "", mailApp: "" });

  // On touch screens the name field would pull the keyboard up right away, so start at the heading there.
  useEffect(() => {
    const hasMouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const nameField = formRef.current?.elements.namedItem("name") as HTMLInputElement | null;
    (hasMouse && nameField ? nameField : headingRef.current)?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (sentBy) {
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [sentBy]);

  // Escape only closes an empty form, so a half-written message is never lost by accident.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const data = formRef.current ? new FormData(formRef.current) : null;
      const hasText = ["name", "email", "message"].some((field) => data?.get(field));
      if (event.key === "Escape" && !hasText) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus("sending");

    try {
      await send(data);
      setSentBy(String(data.get("name")).trim().split(/\s+/)[0]);
    } catch {
      setDrafts(draftLinks(data));
      setStatus("unsent");
    }
  };

  if (sentBy) {
    return (
      <div className={styles.root}>
        <h2 className={styles.heading} ref={headingRef} tabIndex={-1}>
          Got it, {sentBy}. I&apos;ll write back soon.
        </h2>
        <div className={styles.actions}>
          <button type="button" className={styles.send} onClick={onClose}>
            Look around some more
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.root}>
      <h2 className={styles.heading} ref={headingRef} tabIndex={-1}>
        So, what are we building?
      </h2>

      <form ref={formRef} className={styles.form} onSubmit={handleSubmit} onChange={() => setStatus("writing")}>
        {/* Only bots tick this. */}
        <input className={styles.trap} type="checkbox" name="botcheck" tabIndex={-1} aria-hidden="true" />

        <p>
          Hi Akshit, I&apos;m <InlineInput name="name" type="text" label="Your name" placeholder="your name" /> and
          I&apos;d like to talk about
        </p>

        {/* The key picks the new topic when another link is used while the form is already open. */}
        <fieldset key={topic} className={styles.topics}>
          <legend className="sr-only">What it&apos;s about</legend>
          {TOPICS.map((option) => (
            <label key={option}>
              <input type="radio" name="topic" value={option} defaultChecked={option === topic} />
              <span>{option}</span>
            </label>
          ))}
        </fieldset>

        <p>
          Write back to me at{" "}
          <InlineInput name="email" type="email" label="Your email" placeholder="you@email.com" />
        </p>

        <textarea name="message" aria-label="Your message" placeholder="Here's what I have in mind..." rows={2} required />

        <div className={styles.actions}>
          <button type="submit" className={styles.send} disabled={status === "sending"}>
            {status === "sending" ? "Sending" : "Send it"}
          </button>
          <button type="button" className={styles.close} onClick={onClose}>
            Never mind
          </button>
          <p role="status">
            {status === "unsent" ? (
              <>
                Your message is ready. Send it from{" "}
                <a href={drafts.gmail} target="_blank" rel="noopener noreferrer">
                  Gmail
                </a>{" "}
                or <a href={drafts.mailApp}>your mail app</a>.
              </>
            ) : null}
          </p>
        </div>
      </form>
    </div>
  );
}
