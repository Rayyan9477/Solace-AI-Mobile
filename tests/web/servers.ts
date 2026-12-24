/** Imitates the two Solace servers, for the build with accounts. */
import type { BrowserContext, Route } from "@playwright/test";

const USERS = "https://users.solace.test";
const CHAT = "https://chat.solace.test";

interface Account {
  readonly id: string;
  readonly email: string;
  readonly password: string;
  readonly name: string;
  readonly consents: object[];
}

export class Servers {
  readonly accounts = new Map<string, Account>();
  readonly calls: string[] = [];
  /** How long access tokens last. Below 30 every request needs a new one. */
  tokenSeconds = 900;
  /** Whoever refreshes twice with one token is taken for a thief. */
  hasRevoked = false;
  /** Set to hold the answer about agreements back. */
  consentAnswer: Promise<void> = Promise.resolve();
  answerChat: () => { status: number; json: object } = () => ({ json: {}, status: 500 });

  private issued = 0;
  private readonly used = new Set<string>();

  async listen(context: BrowserContext): Promise<void> {
    await context.route(`${USERS}/**`, (route) => this.handle(route));
    await context.route(`${CHAT}/**`, (route) => this.handle(route));
  }

  count(call: string): number {
    return this.calls.filter((made) => made === call).length;
  }

  add(email: string, name: string): Account {
    const consents = [
      "terms_of_service", "privacy_policy", "data_processing", "ai_companion_disclosure",
    ].map((type) => ({
      consent_type: type, granted: true, granted_at: "2026-12-01T10:00:00Z", version: "1.0",
    }));
    const account = { consents, email, id: `id-${name}`, name, password: "Synthetic1pass" };
    this.accounts.set(email, account);
    return account;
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
    const id = token?.split(".")[1];
    return [...this.accounts.values()].find((account) => account.id === id);
  }

  private async answer(call: string, body: Record<string, string>, token?: string) {
    const profile = (account: Account) => ({
      display_name: account.name, email: account.email, user_id: account.id,
    });
    const account = this.byToken(token);
    if (call === "POST /auth/register") {
      const added = this.add(body.email!, body.display_name!);
      added.consents.length = 0;
      return { json: profile(added), status: 201 };
    }
    if (call === "POST /auth/login") {
      const found = this.accounts.get(body.email!);
      return found?.password === body.password
        ? { json: this.tokens(found!) }
        : { json: { detail: "no" }, status: 401 };
    }
    if (call === "POST /auth/refresh") {
      if (this.used.has(body.refresh_token!)) this.hasRevoked = true;
      this.used.add(body.refresh_token!);
      const holder = this.byToken(body.refresh_token);
      await new Promise((resolve) => setTimeout(resolve, 50));
      return this.hasRevoked || !holder ? { json: {}, status: 401 } : { json: this.tokens(holder) };
    }
    if (call === "POST /auth/resend-verification") return { status: 204 };
    if (!account) return { json: {}, status: 401 };
    switch (call) {
      case "POST /auth/logout":
        return { status: 204 };
      case "GET /users/me":
        return { json: profile(account) };
      case "GET /users/me/consent":
        await this.consentAnswer;
        return { json: account.consents };
      case "POST /users/me/consent":
        account.consents.push({ ...body, granted_at: new Date().toISOString() });
        return { json: {}, status: 201 };
      case "POST /orchestrator/sessions":
        return {
          json: { created_at: "2026-12-24T10:00:00Z", session_id: "s-1", thread_id: "t-1" },
        };
      case "GET /orchestrator/sessions/s-1/history":
        return { json: { messages: [] } };
      case "POST /orchestrator/chat":
        return this.answerChat();
      default:
        return { json: { detail: "unknown" }, status: 404 };
    }
  }

  private async handle(route: Route): Promise<void> {
    const request = route.request();
    const headers = {
      "Access-Control-Allow-Headers": "*, Authorization, Content-Type",
      "Access-Control-Allow-Methods": "*",
      "Access-Control-Allow-Origin": "*",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
    const path = new URL(request.url()).pathname.replace("/api/v1", "");
    const call = `${request.method()} ${path}`;
    this.calls.push(call);
    const { json, status = 200 }: { json?: object; status?: number } = await this.answer(
      call,
      (request.postDataJSON() as Record<string, string> | null) ?? {},
      request.headers().authorization?.replace("Bearer ", ""),
    );
    return route.fulfill({
      body: json ? JSON.stringify(json) : undefined,
      contentType: "application/json",
      headers,
      status,
    });
  }
}
