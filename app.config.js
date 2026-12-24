/**
 * What app.json cannot say: things that depend on the build.
 *
 * Phone builds stop here when a server address is missing. Without this check
 * they would be made, and then only say that something is wrong.
 */
const SERVERS = ["EXPO_PUBLIC_SOLACE_USER_SERVICE_URL", "EXPO_PUBLIC_SOLACE_ORCHESTRATOR_URL"];

/** `EAS_BUILD_PROFILE` is there on Expo's build servers and nowhere else. */
function checkServers({ EAS_BUILD_PROFILE: profile, ...env }) {
  if (!profile || profile === "development" || env.EXPO_PUBLIC_SOLACE_DEMO === "1") return;
  const wrong = SERVERS.filter((name) => !env[name]?.trim().startsWith("https://"));
  if (wrong.length > 0) throw new Error(`Set ${wrong.join(" and ")} to an https:// address.`);
}

/** The web app. The links in its emails then open the phone app, where there is one. */
function linksFrom(address) {
  if (!address?.trim()) return {};
  const { hostname, protocol } = new URL(address.trim());
  if (protocol !== "https:") throw new Error("EXPO_PUBLIC_SOLACE_WEB_URL has to start with https://");
  return {
    associatedDomains: [`applinks:${hostname}`],
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        category: ["BROWSABLE", "DEFAULT"],
        data: ["/verify-email", "/reset-password"].map((path) => ({
          host: hostname,
          path,
          scheme: "https",
        })),
      },
    ],
  };
}

module.exports = ({ config }) => {
  checkServers(process.env);
  const { associatedDomains, intentFilters } = linksFrom(process.env.EXPO_PUBLIC_SOLACE_WEB_URL);
  return {
    ...config,
    android: { ...config.android, ...(intentFilters && { intentFilters }) },
    ios: { ...config.ios, ...(associatedDomains && { associatedDomains }) },
  };
};
module.exports.checkServers = checkServers;
