import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AppErrorBoundary } from './components/UiStates';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary fallbackTitle="Không thể khởi động Vạn Giới Hệ Thống">
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
);
