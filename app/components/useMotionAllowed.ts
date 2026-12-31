import { useEffect, useState } from "react";

/** False until the page is running, and whenever the visitor has asked for less motion. */
export function useMotionAllowed() {
  const [isAllowed, setIsAllowed] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const update = () => setIsAllowed(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return isAllowed;
}
