import type { ReactNode } from "react";

import styles from "./DockLayout.module.css";

export interface DockLayoutProps {
  topBar: ReactNode;
  main: ReactNode;
  transport: ReactNode;
  bottom: ReactNode;
}

export function DockLayout({ topBar, main, transport, bottom }: DockLayoutProps) {
  return (
    <div className={styles.shell}>
      <header className={styles.top}>{topBar}</header>
      <div className={styles.main}>{main}</div>
      <div className={styles.transport}>{transport}</div>
      <footer className={styles.bottom}>{bottom}</footer>
    </div>
  );
}
