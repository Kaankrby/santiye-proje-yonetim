import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import Home from '@/app/page';
import { APP_NAME } from '@/lib/app-config';
import '@/app/globals.css';

document.title = APP_NAME;

const root = document.getElementById('root');

if (!root) throw new Error('Uygulama kök elementi bulunamadı.');

createRoot(root).render(
  <StrictMode>
    <Home />
  </StrictMode>,
);
