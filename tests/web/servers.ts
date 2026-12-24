/**
 * Imitates the two Solace servers, for the build with accounts.
 *
 * Shapes follow their interface descriptions in `tests/contracts`, and
 * `servers.contract.test.ts` checks that they do.
 */
import type { BrowserContext, Route } from "@playwright/test";

const USERS = "https://users.solace.test";
const CHAT = "https://chat.solace.test";
const ERRORS = "https://errors.solace.test";
const WHEN = "2026-12-24T10:00:00Z";

interface Account {
  readonly id: string;
  readonly email: string;
  password: string;
  readonly name: string;
  readonly consents: object[];
}

export interface Conversation {
  readonly sessionId: string;
  readonly threadId: string;
  readonly userId: string;
  readonly messages: object[];
}

export interface Request {
  /** `POST /auth/login`: without the server, `/api/v1` and the query. */
  readonly call: string;
  readonly body?: Record<string, string>;
  readonly query?: URLSearchParams;
  /** The access token. */
  readonly token?: string;
}

export interface Answer {
  readonly status?: number;
  readonly json?: object;
}

const refusal = (status: number, code: string): Answer => ({
  json: { error: { code, message: "no", request_id: "synthetic" } },
  status,
});

export class Servers {
  readonly accounts = new Map<string, Account>();
  readonly calls: string[] = [];
  readonly conversations: Conversation[] = [];
  /** The links that were emailed and still work, to the address they went to. */
  readonly links = new Map<string, string>();
  /** How long access tokens last. Below 30 every request needs a new one. */
  tokenSeconds = 900;
  /** Whoever refreshes twice with one token is taken for a thief. */
  hasRevoked = false;
  /** Set to hold the answer about agreements back. */
  consentAnswer: Promise<void> = Promise.resolve();
  /** An answer to give instead of the usual one, or `undefined` for that one. */
  answerChat: () => Answer | undefined = () => undefined;
  /** The message arrives and is answered, but the answer is lost on the way. */
  losesReply = false;
  /** What stands before the servers answers in their place, and not with JSON. */
  webPage: { readonly body: string; readonly status: number } | undefined;
  /** Nothing gets through, as without a connection. */
  isDown = false;

  private issued = 0;
  private readonly used = new Set<string>();
  /** Tokens issued up to here no longer count, per account. */
  private readonly ended = new Map<string, number>();

  async listen(context: BrowserContext): Promise<void> {
    await context.route(`${USERS}/**`, (route) => this.handle(route));
    await context.route(`${CHAT}/**`, (route) => this.handle(route));
    await context.route(`${ERRORS}/**`, (route) => route.fulfill({ status: 204 }));
  }

  count(call: string): number {
    return this.calls.filter((made) => made === call).length;
  }

  add(email: string, name: string): Account {
    const account: Account = {
      consents: [], email, id: `id-${name}`, name, password: "Synthetic1pass",
    };
    for (const type of [
      "terms_of_service", "privacy_policy", "data_processing", "ai_companion_disclosure",
    ]) {
      this.agree(account, { consent_type: type, granted: true, version: "1.0" });
    }
    this.accounts.set(email, account);
    return account;
  }

  /** As after a password change elsewhere: every token of theirs is refused. */
  endSessions(userId: string): void {
    this.ended.set(userId, this.issued);
  }

  private agree(account: Account, consent: object, at = WHEN): object {
    const record = {
      ...consent,
      consent_id: `consent-${account.consents.length + 1}`,
      granted_at: at,
      user_id: account.id,
    };
    account.consents.push(record);
    return record;
  }

  private tokens({ id }: Account): object {
    this.issued += 1;
    return {
      access_token: `access.${id}.${this.issued}`,
      expires_in: this.tokenSeconds,
      refresh_token: `refresh.${id}.${this.issued}`,
      token_type: "Bearer",
    };
  }

  private byToken(token: string | undefined): Account | undefined {
    const [, id, number] = token?.split(".") ?? [];
    if (Number(number) <= (this.ended.get(id!) ?? 0)) return undefined;
    return [...this.accounts.values()].find((account) => account.id === id);
  }

  private profile({ email, id, name }: Account): object {
    return {
      created_at: WHEN,
      display_name: name,
      email,
      email_verified: true,
      locale: "en-US",
      role: "user",
      status: "active",
      timezone: "UTC",
      user_id: id,
    };
  }

  /** What a request gets back. Public so the contract test can ask without a browser. */
  async answer({ call, body = {}, query, token }: Request): Promise<Answer> {
    const account = this.byToken(token);
    if (call === "POST /auth/register") {
      const added = this.add(body.email!, body.display_name!);
      added.consents.length = 0;
      return { json: this.profile(added), status: 201 };
    }
    if (call === "POST /auth/login") {
      const found = this.accounts.get(body.email!);
      return found?.password === body.password
        ? { json: this.tokens(found!) }
        : refusal(401, "INVALID_CREDENTIALS");
    }
    if (call === "POST /auth/refresh") {
      if (this.used.has(body.refresh_token!)) this.hasRevoked = true;
      this.used.add(body.refresh_token!);
      const holder = this.byToken(body.refresh_token);
      await new Promise((resolve) => setTimeout(resolve, 50));
      return this.hasRevoked || !holder ? { json: {}, status: 401 } : { json: this.tokens(holder) };
    }
    if (call === "POST /auth/resend-verification") return { status: 204 };
    if (call === "POST /auth/verify-email") {
      const email = this.links.get(query?.get("token") ?? "");
      if (!email || this.accounts.get(email)?.id !== query?.get("user_id")) {
        return refusal(400, "INVALID_TOKEN");
      }
      this.links.delete(query!.get("token")!);
      return { status: 204 };
    }
    // Password reset is not in the interface descriptions yet. As the app expects it.
    if (call === "POST /auth/password/forgot") {
      if (this.accounts.has(body.email!)) this.links.set("reset-1", body.email!);
      return { status: 204 };
    }
    if (call === "POST /auth/password/reset") {
      const owner = this.accounts.get(this.links.get(body.token!) ?? "");
      if (!owner) return refusal(400, "INVALID_TOKEN");
      this.links.delete(body.token!);
      owner.password = body.new_password!;
      this.endSessions(owner.id);
      return { status: 204 };
    }
    // Nor is asking for the password again: today's service has no such address.
    if (call === "POST /auth/reauth") return { json: { detail: "Not Found" }, status: 404 };
    if (!account) return { json: {}, status: 401 };
    switch (call) {
      case "POST /auth/logout":
        return { status: 204 };
      case "GET /users/me":
        return { json: this.profile(account) };
      case "PUT /users/me": {
        const renamed = { ...account, name: body.display_name! };
        this.accounts.set(account.email, renamed);
        return { json: this.profile(renamed) };
      }
      case "DELETE /users/me":
        this.accounts.delete(account.email);
        return { status: 204 };
      case "POST /users/me/password":
        if (body.current_password !== account.password) {
          return refusal(401, "INVALID_PASSWORD");
        }
        account.password = body.new_password!;
        this.endSessions(account.id);
        return { status: 204 };
      case "GET /users/me/consent":
        await this.consentAnswer;
        return { json: account.consents };
      case "POST /users/me/consent":
        return { json: this.agree(account, body, new Date().toISOString()), status: 201 };
      case "POST /orchestrator/sessions": {
        const number = this.conversations.length + 1;
        const made = {
          messages: [], sessionId: `s-${number}`, threadId: `t-${number}`, userId: account.id,
        };
        this.conversations.push(made);
        return {
          json: {
            created_at: new Date().toISOString(),
            metadata: {},
            session_id: made.sessionId,
            thread_id: made.threadId,
          },
        };
      }
      case "POST /orchestrator/chat":
        return this.chat(account, body);
      default:
        break;
    }
    const history = /^GET \/orchestrator\/sessions\/([^/]+)\/history$/.exec(call);
    const found = history && this.conversation(account, history[1]!, query?.get("thread_id"));
    if (history && found) {
      return {
        json: {
          message_count: found.messages.length,
          messages: found.messages,
          thread_id: found.threadId,
        },
      };
    }
    return { json: { detail: "Not Found" }, status: 404 };
  }

  private conversation(
    { id }: Account,
    sessionId: string,
    threadId: string | null | undefined,
  ): Conversation | undefined {
    return this.conversations.find(
      (one) => one.userId === id && one.sessionId === sessionId && one.threadId === threadId,
    );
  }

  private chat(account: Account, body: Record<string, string>): Answer {
    const instead = this.answerChat();
    if (instead) return instead;
    const found = this.conversation(account, body.session_id!, body.thread_id);
    if (!found || body.user_id !== account.id) return { json: {}, status: 403 };
    const reply = `I hear you: ${body.message}`;
    for (const [role, content] of [["user", body.message], ["assistant", reply]]) {
      found.messages.push({
        content,
        message_id: `m-${found.messages.length + 1}`,
        metadata: {},
        role,
        timestamp: new Date().toISOString(),
      });
    }
    return {
      json: {
        agents_used: [],
        intent: "support",
        intent_confidence: 0.9,
        metadata: {},
        processing_time_ms: 12,
        response: reply,
        safety_flags: {},
        session_id: found.sessionId,
        thread_id: found.threadId,
      },
    };
  }

  private async handle(route: Route): Promise<void> {
    if (this.isDown) return route.abort("internetdisconnected");
    const request = route.request();
    const headers = {
      "Access-Control-Allow-Headers": "*, Authorization, Content-Type",
      "Access-Control-Allow-Methods": "*",
      "Access-Control-Allow-Origin": "*",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
    if (this.webPage) return route.fulfill({ ...this.webPage, contentType: "text/html", headers });
    const url = new URL(request.url());
    const call = `${request.method()} ${url.pathname.replace("/api/v1", "")}`;
    this.calls.push(call);
    const { json, status = 200 } = await this.answer({
      body: (request.postDataJSON() as Record<string, string> | null) ?? undefined,
      call,
      query: url.searchParams,
      token: request.headers().authorization?.replace("Bearer ", ""),
    });
    if (this.losesReply && call === "POST /orchestrator/chat") {
      this.losesReply = false;
      return route.abort("connectionreset");
    }
    return route.fulfill({
      body: json ? JSON.stringify(json) : undefined,
      contentType: "application/json",
      headers,
      status,
    });
  }
}
