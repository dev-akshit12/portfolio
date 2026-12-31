import { FOOTER_LINKS } from "../content";
import EmailLink from "./EmailLink";
import styles from "./Footer.module.css";

export default function Footer() {
  return (
    <footer className={styles.root}>
      <h2 className={styles.line}>
        <span>That&apos;s me.</span> <span>Your turn.</span>
      </h2>
      <a href="#contact" className={styles.button}>
        Tell me what you need
      </a>

      <div className={styles.end}>
        <p>
          {FOOTER_LINKS.map((link, index) => {
            const opensNewTab = !link.href.startsWith("tel:");
            return (
              <span key={link.label} className={styles.link}>
                {link.href.startsWith("mailto:") ? (
                  <EmailLink>{link.label}</EmailLink>
                ) : (
                  <a
                    href={link.href}
                    target={opensNewTab ? "_blank" : undefined}
                    rel={opensNewTab ? "noopener noreferrer" : undefined}
                  >
                    {link.label}
                  </a>
                )}
                {index < FOOTER_LINKS.length - 1 ? ", " : null}
              </span>
            );
          })}
        </p>
        <a href="#home" className={styles.top}>
          Back to top
        </a>
      </div>
    </footer>
  );
}
