import { useEffect, useState } from "react";

import styles from "./Clock.module.css";

function formatClock(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function Clock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <time className={styles.clock} dateTime={now.toISOString()}>
      {formatClock(now)}
    </time>
  );
}
