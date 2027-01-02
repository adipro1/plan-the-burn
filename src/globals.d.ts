/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** '1' in the file for itch.io. Written with a dot, so that the build can leave out what it rules out. */
  readonly VITE_ITCH?: string;
}
