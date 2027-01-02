export const environment = import.meta.env.VITE_FINLY_ENV === "dev" ? "dev" : "prod";
export const releaseVersion = environment === "dev" ? "1.1.0-rc.2" : "1.1.0";
