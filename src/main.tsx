import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/theme/tokens.css';
import './ui/theme/global.css';
import { bootDatabase } from './db/boot';
import { db } from './db/schema';
import { App } from './ui/App';
import { shellCopy } from './ui/copy/shell';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element missing');
}

const root = createRoot(rootElement);
const show = (node: ReactNode) => root.render(<StrictMode>{node}</StrictMode>);

bootDatabase(db, Date.now, () =>
  show(
    <main className="screen">
      <p className="muted">{shellCopy.blocked}</p>
    </main>,
  ),
).then(() => show(<App />));
