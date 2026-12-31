import { MotionConfig } from "motion/react";
import { RouterProvider } from 'react-router';
import { Toaster } from 'sonner';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { router } from './routes';
import { useEffect, useState } from 'react';
import { watchAppUpdates } from './services/appUpdates';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export default function App() {
  const [updateAvailable,setUpdateAvailable]=useState(false);
  useEffect(() => watchAppUpdates(() => setUpdateAvailable(true)), []);
  useEffect(() => {
    const savedTheme = localStorage.getItem("finly-theme");
    const isDark = savedTheme !== "light"; // default to dark
    
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    
    if (isDark) {
      document.documentElement.classList.remove("light-mode");
      document.documentElement.classList.add("dark-mode");
    } else {
      document.documentElement.classList.remove("dark-mode");
      document.documentElement.classList.add("light-mode");
    }
  }, []);

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <MotionConfig reducedMotion="user">
      <RouterProvider router={router} />
      {updateAvailable&&<aside role="status" className="fixed z-[120] top-3 left-3 right-3 mx-auto max-w-lg bg-[var(--surface)] border border-[var(--gold)] rounded-xl p-3 shadow-xl flex items-center gap-3 text-[var(--ink)]">
        <div className="flex-1 min-w-0"><p className="text-sm font-semibold">Finly update available</p><p className="text-xs text-[var(--ink-muted)] mt-1">Save any unfinished entry before refreshing.</p></div>
        <button type="button" className="min-h-11 px-3 rounded-lg bg-[var(--gold)] text-[#241B0A] font-semibold text-sm" onClick={()=>window.location.reload()}>Refresh</button>
      </aside>}
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: 'var(--surface-raised)',
            border: '1px solid var(--divider)',
            color: "var(--ink)",
            fontSize: '13px',
          },
        }}
      />
    </MotionConfig>
    </GoogleOAuthProvider>
  );
}