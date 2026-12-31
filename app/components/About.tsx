import Image from "next/image";
import { HISTORY } from "../content";
import styles from "./About.module.css";

export default function About() {
  return (
    <section className={styles.root} aria-label="Work and studies">
      <figure className={styles.photo}>
        <Image src="/images/portfolio_pic.jpg" alt="Akshit Kohli" width={400} height={400} sizes="240px" />
        <figcaption>The real one. Less wool.</figcaption>
      </figure>

      <ol className={styles.history}>
        {HISTORY.map((entry) => (
          <li key={entry.what}>
            <span className={styles.when}>{entry.when}</span>
            <span>{entry.what}</span>
            <span className={styles.where}>{entry.where}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
