/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend base URL, e.g. http://localhost:8000/api/v1 (see .env.example). */
  readonly VITE_API_URL?: string;
}
