/**
 * @jest-environment node
 *
 * The settings written for the two hosts say what `web-headers.js` says.
 */
import { headersFor } from "../../scripts/web-headers";
import { nginxSettings, vercelSettings } from "../../scripts/web-hosts";

const headers: Record<string, Record<string, string>> = headersFor([
  "https://users.example.test",
  "https://chat.example.test",
  "https://chat.example.test",
]);
const general = headers["/*"]!;

interface Rule {
  readonly source: string;
  readonly headers: readonly { key: string; value: string }[];
}

const vercel = JSON.parse(vercelSettings(headers)) as {
  headers: Rule[];
  rewrites: { source: string; destination: string }[];
};
const matches = (source: string, path: string): boolean => new RegExp(`^${source}$`).test(path);
/** The headers a path gets, and whether any was given twice. */
const sent = (path: string) => {
  const all = vercel.headers.filter(({ source }) => matches(source, path)).flatMap((rule) => rule.headers);
  return {
    doubled: all.length !== new Set(all.map(({ key }) => key)).size,
    values: Object.fromEntries(all.map(({ key, value }) => [key, value])),
  };
};

it("lets the app talk to its two servers and nowhere else", () => {
  expect(general["Content-Security-Policy"]).toContain(
    "connect-src 'self' https://users.example.test https://chat.example.test; ",
  );
  expect(general["Content-Security-Policy"]).toContain("default-src 'none'");
});

it.each(["/", "/journal/new", "/sw.js", "/status.json"])("Vercel: %s is asked for anew, with every header", (path) => {
  expect(sent(path)).toEqual({ doubled: false, values: general });
});

it.each(["/_expo/static/js/web/app-1a2b.js", "/assets/sounds/rain.wav"])("Vercel: %s is kept for a year", (path) => {
  expect(sent(path)).toEqual({
    doubled: false,
    values: { ...general, "Cache-Control": "public, max-age=31536000, immutable" },
  });
});

it("Vercel: addresses inside the app get the page, missing files do not", () => {
  const [{ source, destination }] = vercel.rewrites as [{ source: string; destination: string }];
  expect(destination).toBe("/index.html");
  for (const path of ["/journal/new", "/verify-email", "/assets-and-more"]) {
    expect([path, matches(source, path)]).toEqual([path, true]);
  }
  for (const path of ["/_expo/static/js/gone.js", "/assets/gone.png", "/.well-known/assetlinks.json"]) {
    expect([path, matches(source, path)]).toEqual([path, false]);
  }
});

const nginx = nginxSettings(headers);
/** The lines of each `location` block. */
const blocks = Object.fromEntries(
  [...nginx.matchAll(/^location (= )?(\S+) \{\n?([\s\S]*?)\}$/gm)].map(([, , path, inside]) => [path!, inside!]),
);

it.each(["/", "/_expo/static/", "/assets/"])("nginx: %s sends every header, also on errors", (path) => {
  for (const [name, value] of Object.entries(general)) {
    if (name === "Cache-Control") continue;
    expect(blocks[path]).toContain(`add_header ${name} "${value}" always;`);
  }
});

it("nginx: keeps built files for a year, but never remembers that one is missing", () => {
  expect(blocks["/_expo/static/"]).toContain('"public, max-age=31536000, immutable";');
  expect(blocks["/assets/"]).toContain('"public, max-age=31536000, immutable";');
  expect(blocks["/"]).toContain('add_header Cache-Control "no-cache";');
  expect(nginx).not.toMatch(/Cache-Control "[^"]*" always/);
});

it("nginx: serves the page for addresses in the app, a 404 for missing files", () => {
  expect(blocks["/"]).toContain("try_files $uri /index.html;");
  expect(blocks["/_expo/static/"]).toContain("try_files $uri =404;");
  expect(blocks["/assets/"]).toContain("try_files $uri =404;");
  expect(blocks["/vercel.json"]).toContain("return 404;");
});
