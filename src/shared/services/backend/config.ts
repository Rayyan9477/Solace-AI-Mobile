/**
 * Backend configuration.
 *
 * @description Decides, once, whether this build talks to the Solace backend
 *   or runs the local demo. There are three outcomes, not two: a build with
 *   only one URL, or a malformed one, is `misconfigured`. It must never fall
 *   back to the demo, because the demo accepts any password and answers with
 *   scripted text, and someone would take that for the real service.
 *
 *   - `EXPO_PUBLIC_SOLACE_USER_SERVICE_URL` (local Compose: port 8001)
 *   - `EXPO_PUBLIC_SOLACE_ORCHESTRATOR_URL` (local Compose: port 8000)
 *   - `EXPO_PUBLIC_SOLACE_DEMO=1` makes a release build the demo
 *
 *   These are public by definition (inlined in the bundle). Never put a
 *   secret in them.
 *
 * @module shared/services/backend
 */

export type BackendConfig =
  | { readonly mode: "demo" }
  | { readonly mode: "misconfigured"; readonly reason: string }
  | {
      readonly mode: "remote";
      readonly userServiceUrl: string;
      readonly orchestratorUrl: string;
    };

export interface BackendEnv {
  readonly userServiceUrl?: string;
  readonly orchestratorUrl?: string;
}

/** Expo only inlines `process.env.EXPO_PUBLIC_*` when written out in full. */
function readEnv(): BackendEnv {
  return {
    userServiceUrl: process.env.EXPO_PUBLIC_SOLACE_USER_SERVICE_URL,
    orchestratorUrl: process.env.EXPO_PUBLIC_SOLACE_ORCHESTRATOR_URL,
  };
}

/**
 * Resolve the backend mode.
 *
 * @param env - raw values; defaults to the build's environment
 * @param allowHttp - plain HTTP is for local development only: these requests
 *   carry credentials and mental-health conversations
 * @param isDemoAllowed - a release build is the demo only when it was asked for
 */
export function resolveBackendConfig(
  env: BackendEnv = readEnv(),
  allowHttp: boolean = __DEV__,
  isDemoAllowed: boolean = __DEV__ || process.env.EXPO_PUBLIC_SOLACE_DEMO === "1",
): BackendConfig {
  const user = env.userServiceUrl?.trim() ?? "";
  const orchestrator = env.orchestratorUrl?.trim() ?? "";
  if (!user && !orchestrator) {
    return isDemoAllowed
      ? { mode: "demo" }
      : { mode: "misconfigured", reason: "no service URL is set" };
  }
  if (!user || !orchestrator) {
    return { mode: "misconfigured", reason: "only one service URL is set" };
  }

  const userServiceUrl = normaliseBaseUrl(user, allowHttp);
  const orchestratorUrl = normaliseBaseUrl(orchestrator, allowHttp);
  if (!userServiceUrl || !orchestratorUrl) {
    return {
      mode: "misconfigured",
      reason: "a service URL is malformed, or is not HTTPS in a release build",
    };
  }
  return { mode: "remote", userServiceUrl, orchestratorUrl };
}

/** Accept `scheme://host[:port][/path]` only; strip trailing slashes. */
function normaliseBaseUrl(raw: string, allowHttp: boolean): string | null {
  const match = /^(https?):\/\/[^\s/?#@]+(\/[^\s?#]*)?$/i.exec(raw);
  if (!match) return null;
  if (match[1]!.toLowerCase() === "http" && !allowHttp) return null;
  return raw.replace(/\/+$/, "");
}
