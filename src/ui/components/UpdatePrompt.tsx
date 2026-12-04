import { useRegisterSW } from 'virtual:pwa-register/react';
import { useState } from 'react';
import { shellCopy } from '../copy/shell';
import styles from './UpdatePrompt.module.css';

interface UpdatePromptViewProps {
  needRefresh: boolean;
  onReload: () => void;
  onDismiss: () => void;
}

export function UpdatePromptView({ needRefresh, onReload, onDismiss }: UpdatePromptViewProps) {
  if (!needRefresh) {
    return null;
  }
  return (
    <div className={`card ${styles.update}`} role="status">
      <span>{shellCopy.update.line}</span>
      <div className={styles.actions}>
        <button type="button" className="btn-primary" onClick={onReload}>
          {shellCopy.update.reload}
        </button>
        <button type="button" className="btn-secondary" onClick={onDismiss}>
          {shellCopy.update.later}
        </button>
      </div>
    </div>
  );
}

// Calling useRegisterSW registers the worker (injectRegister is off in vite.config.ts).
// A waiting worker only takes over, and the page only reloads, when the user taps Reload.
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  // Later hides the prompt for this page load; a manual reload shows it again while the
  // worker is still waiting.
  const [dismissed, setDismissed] = useState(false);

  return (
    <UpdatePromptView
      needRefresh={needRefresh && !dismissed}
      onReload={() => {
        void updateServiceWorker(true);
      }}
      onDismiss={() => setDismissed(true)}
    />
  );
}
