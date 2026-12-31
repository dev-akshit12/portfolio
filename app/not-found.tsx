import Link from "next/link";

export default function NotFound() {
  return (
    <main className="not-found">
      <h1 className="statement">Nothing here. The link may be old or mistyped.</h1>
      <Link href="/">Back to the start</Link>
    </main>
  );
}
