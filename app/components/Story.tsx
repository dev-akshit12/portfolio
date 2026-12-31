import { Fragment } from "react";
import { ABOUT } from "../content";
import styles from "./Story.module.css";

/** Each word on its own, so useScrollFocus can sharpen them one after the other. */
function Words({ text, from = 0 }: { text: string; from?: number }) {
  return text.split(" ").map((word, index) => (
    <Fragment key={`${index}-${word}`}>
      {index > 0 ? " " : null}
      <span className={styles.word} data-word={from + index}>
        {word}
      </span>
    </Fragment>
  ));
}

/** Who he is, told next to the character while the hero stays in place. */
export default function Story() {
  return (
    <section className={styles.root} id="about" aria-label="About">
      {ABOUT.map(({ lead, detail }) => (
        <div key={lead} className={styles.block} data-gaze data-tilt>
          <p className={styles.lead}>
            <Words text={lead} />
          </p>
          <p className={styles.detail}>
            <Words text={detail} from={4} />
          </p>
        </div>
      ))}
    </section>
  );
}
