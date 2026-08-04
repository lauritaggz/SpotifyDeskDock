import type { MockScenario } from "@/spotify/mock/scenarios";
import { MOCK_SCENARIOS } from "@/spotify/mock/scenarios";

import styles from "./DebugPanel.module.css";

export interface DebugPanelProps {
  scenario: MockScenario;
  onChange: (scenario: MockScenario) => void;
}

/** Solo debe montarse en desarrollo. No se incluye en builds de producción. */
export function DebugPanel({ scenario, onChange }: DebugPanelProps) {
  return (
    <aside className={styles.panel} aria-label="Panel de desarrollo">
      <label htmlFor="mock-scenario" className={styles.label}>
        Escenario mock
      </label>
      <select
        id="mock-scenario"
        className={styles.select}
        value={scenario}
        onChange={(event) => onChange(event.target.value as MockScenario)}
        data-testid="debug-scenario"
      >
        {MOCK_SCENARIOS.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </aside>
  );
}
