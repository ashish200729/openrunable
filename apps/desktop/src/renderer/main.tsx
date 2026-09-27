import React from 'react';
import { createRoot } from 'react-dom/client';
import '@openrunable/ui/styles.css';
import { DesktopApp } from './app/DesktopApp';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <DesktopApp />
  </React.StrictMode>
);
