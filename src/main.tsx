import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Только для разработки: доступ к БД из консоли/тестовых скриптов
if (import.meta.env.DEV) {
  void import('./db/db').then(({ db }) => Object.assign(window, { __db: db }));
}
