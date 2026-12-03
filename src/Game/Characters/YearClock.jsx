// The time a model year has taken, counted each second while the year is written. It reads "m:ss" in either
// language. The words beside it are the status the screen reader announces; the clock itself is not read out.
import React, { useEffect, useState } from "react";
import { elapsedText } from "./yearProgress.js";

/** `since`: when the year was started, in milliseconds since the epoch. */
export default function YearClock({ since, className }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <time className={className} aria-hidden="true">{elapsedText(since ? now - since : 0)}</time>;
}
