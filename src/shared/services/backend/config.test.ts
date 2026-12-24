import { resolveBackendConfig } from "./config";

const USER = "http://localhost:8001";
const ORCHESTRATOR = "http://localhost:8000";

describe("resolveBackendConfig", () => {
  it("is the demo only when nothing is configured", () => {
    expect(resolveBackendConfig({})).toEqual({ mode: "demo" });
    expect(
      resolveBackendConfig({ userServiceUrl: " ", orchestratorUrl: "" }),
    ).toEqual({ mode: "demo" });
  });

  it("is remote when both URLs are set, without trailing slashes", () => {
    expect(
      resolveBackendConfig({
        userServiceUrl: `${USER}/`,
        orchestratorUrl: ORCHESTRATOR,
      }),
    ).toEqual({
      mode: "remote",
      userServiceUrl: USER,
      orchestratorUrl: ORCHESTRATOR,
    });
  });

  // Falling back to the demo here would accept any password.
  it.each([
    ["one URL missing", { userServiceUrl: USER }],
    ["no scheme", { userServiceUrl: "localhost:8001", orchestratorUrl: ORCHESTRATOR }],
    ["credentials in the URL", { userServiceUrl: "https://a:b@host", orchestratorUrl: ORCHESTRATOR }],
    ["a query string", { userServiceUrl: `${USER}?x=1`, orchestratorUrl: ORCHESTRATOR }],
  ])("is misconfigured, not the demo, with %s", (_name, env) => {
    expect(resolveBackendConfig(env).mode).toBe("misconfigured");
  });

  it("refuses plain HTTP in a release build", () => {
    const env = { userServiceUrl: USER, orchestratorUrl: ORCHESTRATOR };
    expect(resolveBackendConfig(env, false).mode).toBe("misconfigured");
    expect(
      resolveBackendConfig(
        { userServiceUrl: "https://a.test", orchestratorUrl: "https://b.test" },
        false,
      ).mode,
    ).toBe("remote");
  });

  it("never turns a release build into the demo by accident", () => {
    expect(resolveBackendConfig({}, false, false).mode).toBe("misconfigured");
    expect(resolveBackendConfig({}, false, true).mode).toBe("demo");
  });
});
