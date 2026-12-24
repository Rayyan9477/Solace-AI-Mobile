import Constants from "expo-constants";

/** The one version number, from `app.json`. For the page and for support. */
export const APP_VERSION: string = Constants.expoConfig?.version ?? "unknown";
