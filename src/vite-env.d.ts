/// <reference types="vite/client" />

// Build-time defines from vite.config.ts.
declare const __APP_VERSION__: string;
declare const __APP_BUILD__: string;
declare const __PWA_ENABLED__: boolean;
declare const __E2E_HARNESS__: boolean;
/** True in every sample-data build: the demo and the PR previews. */
declare const __DEMO__: boolean;
/** Pull request number and short commit of a PR preview build; empty strings in any other build. */
declare const __PR_NUMBER__: string;
declare const __PR_COMMIT__: string;
