/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend base URL; defaults to the live backend when unset (see .env.example). */
  readonly VITE_API_URL?: string;
}
