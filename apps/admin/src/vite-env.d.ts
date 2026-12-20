/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend base URL; defaults to the live backend when unset (see .env.example). */
  readonly VITE_API_URL?: string;
  /** Public Google web OAuth client ID; Google sign-in is hidden when unset (#268). */
  readonly VITE_GOOGLE_WEB_CLIENT_ID?: string;
}
