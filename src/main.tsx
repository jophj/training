import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/theme/tokens.css';
import './ui/theme/global.css';
import { App } from './ui/App';
import { AppProvider } from './ui/AppProvider';
import { BootGate } from './ui/BootGate';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element missing');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppProvider>
      <BootGate>
        <App />
      </BootGate>
    </AppProvider>
  </StrictMode>,
);
