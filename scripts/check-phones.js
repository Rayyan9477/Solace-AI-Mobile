/**
 * Checks what ends up in the settings of the phone apps. Several packages write
 * into them, and one can undo what another needs: that has happened.
 *
 *   npm run check:phones
 */
const { execFileSync } = require("child_process");
const assert = require("assert");
const path = require("path");

const { checkServers } = require("../app.config");

const config = JSON.parse(
  execFileSync("npx", ["expo", "config", "--type", "introspect", "--json"], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, EXPO_PUBLIC_SOLACE_WEB_URL: "https://app.example.com" },
    maxBuffer: 1e8,
  }).toString(),
);
const { infoPlist, entitlements } = config._internal.modResults.ios;
const { manifest } = config._internal.modResults.android.manifest;
const application = manifest.application[0];
const granted = (manifest["uses-permission"] ?? [])
  .filter(({ $ }) => $["tools:node"] !== "remove")
  .map(({ $ }) => $["android:name"].replace("android.permission.", ""))
  .sort();

// Without these texts iOS ends the app when it asks.
for (const name of ["Microphone", "SpeechRecognition", "FaceID"]) {
  assert(infoPlist[`NS${name}UsageDescription`], `iOS: no reason given for ${name}`);
}
for (const name of ["Camera", "PhotoLibrary", "LocationWhenInUse", "Contacts"]) {
  assert(!infoPlist[`NS${name}UsageDescription`], `iOS: ${name} is not needed`);
}
assert(infoPlist.UIBackgroundModes?.includes("audio"), "iOS: sounds stop with the screen off");
assert.deepStrictEqual(entitlements["com.apple.developer.associated-domains"], [
  "applinks:app.example.com",
]);
assert.deepStrictEqual(granted, [
  "ACCESS_NETWORK_STATE",
  "INTERNET",
  "MODIFY_AUDIO_SETTINGS",
  "RECORD_AUDIO",
  "USE_BIOMETRIC",
  "USE_FINGERPRINT",
  "VIBRATE",
]);
assert.strictEqual(application.$["android:allowBackup"], "false", "Android: diaries in backups");

const servers = {
  EXPO_PUBLIC_SOLACE_ORCHESTRATOR_URL: "https://chat.example.com",
  EXPO_PUBLIC_SOLACE_USER_SERVICE_URL: "https://users.example.com",
};
checkServers({ EAS_BUILD_PROFILE: "pilot", ...servers });
checkServers({ EAS_BUILD_PROFILE: "demo", EXPO_PUBLIC_SOLACE_DEMO: "1" });
assert.throws(() => checkServers({ EAS_BUILD_PROFILE: "pilot" }), /USER_SERVICE_URL and/);
assert.throws(
  () => checkServers({ EAS_BUILD_PROFILE: "production", ...servers, EXPO_PUBLIC_SOLACE_ORCHESTRATOR_URL: "http://x" }),
  /ORCHESTRATOR_URL/,
);
console.log("The settings of both phone apps are as they should be.");
