import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { readDeepLink, stripTokenFromUrl } from './lib/deep-link';
import { useAppStore } from './store/app-store';

useAppStore.getState().applyDeepLink(readDeepLink(window.location));
stripTokenFromUrl();

// biome-ignore lint/style/noNonNullAssertion: index.html always defines #root
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
