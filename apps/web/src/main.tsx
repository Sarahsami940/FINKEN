import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { InstallPrompt } from './components/InstallPrompt';
import { registerServiceWorker } from './data/pwa';
import { takeInviteFromLink } from './onboarding/inviteLink';
import './index.css';

takeInviteFromLink();
registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <InstallPrompt />
  </StrictMode>,
);
