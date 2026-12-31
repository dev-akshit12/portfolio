import { EMAIL } from "../content";

/** A new mail to Akshit, in Gmail or in the visitor's own mail app. */
export function mailLinks(subject: string, body = "") {
  const su = encodeURIComponent(subject);
  const text = encodeURIComponent(body);

  return {
    gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${EMAIL}&su=${su}${body && `&body=${text}`}`,
    mailApp: `mailto:${EMAIL}?subject=${su}${body && `&body=${text}`}`,
  };
}
