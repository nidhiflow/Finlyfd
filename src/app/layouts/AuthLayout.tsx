import {environment,releaseVersion} from "../services/release";
import { Outlet } from "react-router";

export function AuthLayout() {
  return (
    <div className="min-h-[100dvh] bg-[var(--bg-deep)] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-md md:max-w-xl mx-auto w-full flex-1">
        {environment==="dev"&&<div className="text-center text-xs p-2 bg-[#D4A24C] text-black">DEV · Test data only · v{releaseVersion}</div>}<Outlet />
      </div>
    </div>
  );
}
