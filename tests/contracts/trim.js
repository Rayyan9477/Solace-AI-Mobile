/**
 * Keeps only what the app uses of the servers' interface descriptions.
 *
 *   node tests/contracts/trim.js user-openapi.json orchestrator-openapi.json
 */
const fs = require("fs");
const path = require("path");

const USED = {
  "orchestrator.openapi.json": [
    "/api/v1/orchestrator/chat",
    "/api/v1/orchestrator/sessions",
    "/api/v1/orchestrator/sessions/{session_id}/history",
  ],
  "user-service.openapi.json": [
    "/api/v1/auth/login",
    "/api/v1/auth/logout",
    "/api/v1/auth/refresh",
    "/api/v1/auth/register",
    "/api/v1/auth/resend-verification",
    "/api/v1/auth/verify-email",
    "/api/v1/users/me",
    "/api/v1/users/me/consent",
    "/api/v1/users/me/password",
  ],
};

function trim(document, paths) {
  const schemas = {};
  const follow = (part) => {
    if (typeof part !== "object" || part === null) return;
    const name = part.$ref?.split("/").pop();
    if (name && !schemas[name]) {
      schemas[name] = document.components.schemas[name];
      follow(schemas[name]);
    }
    Object.values(part).forEach(follow);
  };
  const kept = {};
  for (const address of paths) {
    // One that is gone is left out; the contract test then names it.
    if (document.paths[address]) kept[address] = document.paths[address];
  }
  follow(kept);
  return { openapi: document.openapi, info: document.info, paths: kept, components: { schemas } };
}

const [users, chat] = process.argv.slice(2);
if (!users || !chat) {
  console.error("Usage: node tests/contracts/trim.js <user-service> <orchestrator>");
  process.exit(1);
}
for (const [name, file] of [
  ["user-service.openapi.json", users],
  ["orchestrator.openapi.json", chat],
]) {
  const document = trim(JSON.parse(fs.readFileSync(file, "utf8")), USED[name]);
  fs.writeFileSync(path.join(__dirname, name), `${JSON.stringify(document, null, 2)}\n`);
}
