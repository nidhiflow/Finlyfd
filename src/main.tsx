import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import './styles/tailwind.css';
import './styles/theme.css';
import './styles/index.css';
import { warmUpBackend } from './app/services/api';

// The legacy Render origin has no production auth session and is not an
// allowed API origin. Send it to the canonical application before any API call.
if (window.location.hostname === 'finlyfd.onrender.com') {
  window.location.replace('https://nidhiflow.in' + window.location.pathname + window.location.search + window.location.hash);
} else {
  warmUpBackend();
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
