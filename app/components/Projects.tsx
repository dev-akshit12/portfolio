import Image from "next/image";
import type { ReactNode } from "react";
import { WORK } from "../content";
import ChatDemo from "./ChatDemo";
import GameDemo from "./GameDemo";
import styles from "./Projects.module.css";

type BuildProps = {
  name: string;
  children: ReactNode;
  screenshot: string;
  demo: ReactNode;
  code?: string;
};

function Build({ name, children, screenshot, demo, code }: BuildProps) {
  return (
    <article className={styles.build}>
      {demo}
      <div className={styles.caption}>
        <h3>{name}</h3>
        <p>{children}</p>
        <figure className={styles.real}>
          <Image src={screenshot} alt={`Screenshot of ${name}`} width={1800} height={869} sizes="320px" />
          <figcaption>
            The full version runs on AWS. I switch it on for demos.{" "}
            <a href="#contact-demo">Request a live demo</a>
            {code ? (
              <>
                {" "}
                or{" "}
                <a href={code} target="_blank" rel="noopener noreferrer">
                  read the code
                </a>
              </>
            ) : null}
          </figcaption>
        </figure>
      </div>
    </article>
  );
}

export default function Projects() {
  return (
    <section className={styles.root} id="projects">
      <h2 className="statement comes-into-focus">Two things I made. Go on, try them.</h2>

      <Build
        name="Encrypted Chat System"
        screenshot="/images/projects/chat-main.webp"
        demo={<ChatDemo />}
      >
        Private messaging built with Django and Next.js. The full version also has encrypted files, voice and video
        calls, and a login with no password. The encryption in the chat above is real, and nothing you write leaves
        this page.
      </Build>

      <Build
        name="Online Multiplayer Drawing Game"
        screenshot="/images/projects/drawing-main.webp"
        demo={<GameDemo />}
        code="https://github.com/dev-akshit12/skribbl"
      >
        One player draws, the others guess, and whoever gets it first scores the most. The idea comes from Skribbl.
        Meera and Kabir above are scripted. In the full game they are real people, and nobody has to sign up.
      </Build>

      <div className={styles.work}>
        <h2 className="statement comes-into-focus">And three I work on with a team, at Craw Cyber Security.</h2>
        <ul>
          {WORK.map((item) => (
            <li key={item.name}>
              <h3>{item.name}</h3>
              <p>{item.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
