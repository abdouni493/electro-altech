/// <reference types="vite/client" />

// The demo build reads no environment variables: there is no backend to point
// at. Declare new ones here if that ever changes.
interface ImportMetaEnv {}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
