/**
 * @jest-environment node
 *
 * The app's real connection code is run against the imitated servers, and every
 * request and answer is held against what the services describe.
 */
import { readFileSync } from "fs";
import { join } from "path";

import { createAccountApi } from "../../src/shared/services/backend/accountApi";
import { createAuthSession } from "../../src/shared/services/backend/authSession";
import { createChatApi, MAX_MESSAGE_LENGTH } from "../../src/shared/services/backend/chatApi";
import { Servers, type Answer } from "../web/servers";
import orchestrator from "./orchestrator.openapi.json";
import users from "./user-service.openapi.json";

/** Sent by the app, and not described yet: the backend is building these. */
const COMING = [
  "DELETE /api/v1/users/me: header X-Reauth-Token",
  "POST /api/v1/auth/password/forgot",
  "POST /api/v1/auth/password/reset",
  "POST /api/v1/auth/reauth",
  // The next version reads the link's values from the body, and needs no user id.
  "POST /api/v1/auth/verify-email: body token",
  "POST /api/v1/auth/verify-email: body user_id",
  "POST /api/v1/auth/verify-email: without query token",
  "POST /api/v1/auth/verify-email: without query user_id",
];

interface Schema {
  readonly $ref?: string;
  readonly type?: string;
  readonly anyOf?: readonly Schema[];
  readonly items?: Schema;
  readonly properties?: Readonly<Record<string, Schema>>;
  readonly required?: readonly string[];
  readonly minLength?: number;
  readonly maxLength?: number;
}

interface Operation {
  readonly parameters?: readonly { name: string; in: string; required?: boolean }[];
  readonly requestBody?: { content: { "application/json": { schema: Schema } } };
  readonly responses: Record<string, { content?: { "application/json": { schema: Schema } } }>;
}

interface Document {
  readonly paths: Record<string, Record<string, Operation>>;
  readonly components: { readonly schemas: Record<string, Schema> };
}

const DOCUMENTS: Record<string, Document> = {
  "https://chat.solace.test": orchestrator as unknown as Document,
  "https://users.solace.test": users as unknown as Document,
};

function find(origin: string, method: string, path: string): Operation | undefined {
  const paths = Object.entries(DOCUMENTS[origin]!.paths);
  const found = paths.find(([template]) =>
    new RegExp(`^${template.replace(/\{\w+\}/g, "[^/]+")}$`).test(path),
  );
  return found?.[1][method.toLowerCase()];
}

/** What is wrong with `value`, if anything. */
function faults(value: unknown, schema: Schema, document: Document, at: string): string[] {
  if (schema.$ref) {
    return faults(value, document.components.schemas[schema.$ref.split("/").pop()!]!, document, at);
  }
  if (schema.anyOf) {
    const each = schema.anyOf.map((one) => faults(value, one, document, at));
    return each.some((found) => found.length === 0) ? [] : each[0]!;
  }
  const kind = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
  const wanted = schema.type === "integer" ? "number" : schema.type;
  if (wanted && kind !== wanted) return [`${at} is ${kind}, not ${schema.type}`];
  if (typeof value === "string") {
    const isShort = value.length < (schema.minLength ?? 0);
    const isLong = value.length > (schema.maxLength ?? Infinity);
    return isShort || isLong ? [`${at} has ${value.length} characters`] : [];
  }
  if (Array.isArray(value) && schema.items) {
    return value.flatMap((one, i) => faults(one, schema.items!, document, `${at}[${i}]`));
  }
  if (kind !== "object" || !schema.properties) return [];
  const object = value as Record<string, unknown>;
  return [
    ...(schema.required ?? []).filter((key) => !(key in object)).map((key) => `${at}.${key} is missing`),
    ...Object.entries(object).flatMap(([key, one]) =>
      schema.properties![key]
        ? faults(one, schema.properties![key]!, document, `${at}.${key}`)
        : [`${at}.${key} is not described`],
    ),
  ];
}

interface Sent {
  readonly origin: string;
  readonly method: string;
  readonly path: string;
  readonly query: URLSearchParams;
  readonly headers: Record<string, string>;
  readonly body?: Record<string, unknown>;
  readonly answer: Answer;
}

/** Calls every method the app has, and keeps what went over the wire. */
async function useEverything(): Promise<{ sent: Sent[]; unused: string[] }> {
  const servers = new Servers();
  const sent: Sent[] = [];
  let hasReauth = false;
  const fetchImpl = (async (url: string, init: RequestInit) => {
    const address = new URL(url);
    const method = init.method!;
    const headers = init.headers as Record<string, string>;
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    const call = `${method} ${address.pathname.replace("/api/v1", "")}`;
    const answer: Answer =
      hasReauth && call === "POST /auth/reauth"
        ? { json: { reauth_token: "again-1" } }
        : await servers.answer({
            body,
            call,
            query: address.searchParams,
            token: headers.Authorization?.replace("Bearer ", ""),
          });
    sent.push({
      answer, body, headers, method, origin: address.origin, path: address.pathname,
      query: address.searchParams,
    });
    const status = answer.status ?? 200;
    return {
      headers: { get: () => null },
      ok: status < 300,
      status,
      text: async () => JSON.stringify(answer.json ?? {}),
    };
  }) as unknown as typeof fetch;

  const called = new Set<string>();
  const counted = <T extends object>(name: string, api: T): { api: T; all: string[] } => ({
    all: Object.keys(api).map((key) => `${name}.${key}`),
    api: new Proxy(api, {
      get(target, key: string) {
        called.add(`${name}.${key}`);
        return target[key as keyof T];
      },
    }),
  });

  let stored: string | null = null;
  const userServiceUrl = "https://users.solace.test";
  const session = createAuthSession({
    fetchImpl,
    storage: {
      clear: async () => void (stored = null),
      read: async () => stored,
      write: async (value) => void (stored = value),
    },
    userServiceUrl,
  });
  const auth = counted("auth", session);
  const account = counted("account", createAccountApi({ auth: session, fetchImpl, userServiceUrl }));
  const chat = counted("chat", createChatApi("https://chat.solace.test", session));

  const email = "synthetic.tester@example.com";
  const password = "Synthetic1pass";
  await account.api.register({ displayName: "Ann", email, password });
  await account.api.resendVerification(email);
  servers.links.set("confirm-1", email);
  await account.api.verifyEmail("confirm-1", "id-Ann");
  // A link without a user id, which today's service turns down.
  await account.api.verifyEmail("confirm-2").catch(() => undefined);

  auth.api.onEnded(() => undefined);
  await auth.api.signIn(email, password);
  await auth.api.restore();
  auth.api.currentUser();
  await auth.api.refreshProfile();
  await auth.api.renew();
  await auth.api.request(`${userServiceUrl}/api/v1/users/me`);

  await account.api.recordConsents({ crisisContact: true });
  expect(await account.api.hasRequiredConsents()).toBe(true);
  await account.api.updateDisplayName("Annie");

  const conversation = await chat.api.createConversation();
  await chat.api.sendMessage(conversation, "x".repeat(MAX_MESSAGE_LENGTH));
  expect(await chat.api.loadHistory(conversation)).toHaveLength(2);

  await account.api.requestPasswordReset(email);
  await account.api.resetPassword("reset-1", password);
  await auth.api.signIn(email, password);
  await account.api.changePassword(password, "Another1synthetic");
  await account.api.deleteAccount("Another1synthetic");

  // Once the server can ask for the password again.
  await account.api.register({ displayName: "Ann", email, password });
  await auth.api.signIn(email, password);
  hasReauth = true;
  await account.api.deleteAccount(password);
  await auth.api.signOut();
  servers.add(email, "Ann");
  await auth.api.signIn(email, password);
  await auth.api.signOut();

  const unused = [...auth.all, ...account.all, ...chat.all].filter((name) => !called.has(name));
  return { sent, unused };
}

/** Where a request differs from the description. */
function gaps({ origin, method, path, query, headers, body }: Sent): string[] {
  const name = `${method} ${path}`;
  const operation = find(origin, method, path);
  if (!operation) return [name];
  const found: string[] = [];
  const parameters = operation.parameters ?? [];
  const described = (kind: string) => parameters.filter((one) => one.in === kind);
  for (const key of query.keys()) {
    if (!described("query").some((one) => one.name === key)) found.push(`${name}: query ${key}`);
  }
  for (const { name: key, required } of described("query")) {
    if (required && !query.has(key)) found.push(`${name}: without query ${key}`);
  }
  for (const key of Object.keys(headers)) {
    // Whether a token is needed is not said by the descriptions.
    if (["Accept", "Authorization", "Content-Type"].includes(key)) continue;
    const isKnown = described("header").some((one) => one.name.toLowerCase() === key.toLowerCase());
    if (!isKnown) found.push(`${name}: header ${key}`);
  }
  const schema = operation.requestBody?.content["application/json"].schema;
  if (!schema) return [...found, ...Object.keys(body ?? {}).map((key) => `${name}: body ${key}`)];
  return [
    ...found,
    ...faults(body ?? {}, schema, DOCUMENTS[origin]!, "body").map((fault) => `${name}: ${fault}`),
  ];
}

let used: Awaited<ReturnType<typeof useEverything>>;
beforeAll(async () => {
  // Signing out of a deleted account is refused, and the app says so there.
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  used = await useEverything();
});

it("has tried every method of the app's connection code", () => {
  expect(used.unused).toEqual([]);
});

it("sends only what the services describe, and all they require, except what is coming", () => {
  expect([...new Set(used.sent.flatMap(gaps))].sort()).toEqual([...COMING].sort());
});

it("imitates the answers as they are described", () => {
  const wrong = used.sent.flatMap(({ origin, method, path, answer }) => {
    const operation = find(origin, method, path);
    const status = answer.status ?? 200;
    if (!operation || status >= 300) return [];
    const described = operation.responses[String(status)];
    if (!described) return [`${method} ${path} answers ${status}`];
    const schema = described.content?.["application/json"].schema;
    if (!schema) return answer.json ? [`${method} ${path} answers with a body`] : [];
    return faults(answer.json, schema, DOCUMENTS[origin]!, `${method} ${path}`);
  });
  expect(wrong).toEqual([]);
});

it("imitates no address that neither is described nor is coming", () => {
  const source = readFileSync(join(__dirname, "../web/servers.ts"), "utf8");
  const imitated = [...source.matchAll(/(?:call ===|case) "(GET|POST|PUT|DELETE) (\/[^"]+)"/g)];
  expect(imitated.length).toBeGreaterThan(10);
  const unknown = imitated
    .map(([, method, path]) => {
      const origin = path!.startsWith("/orchestrator") ? "chat" : "users";
      return find(`https://${origin}.solace.test`, method!, `/api/v1${path}`)
        ? null
        : `${method} /api/v1${path}`;
    })
    .filter((call) => call !== null);
  expect(unknown.filter((call) => !COMING.includes(call!))).toEqual([]);
});
