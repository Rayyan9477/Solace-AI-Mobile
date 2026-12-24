/** The headers and addresses of `web-headers.js`, as settings for a host. */

/** Files with a hash in their name. A missing one is a 404, never a page. */
const isFolder = (pattern) => pattern !== "/*";
const folderOf = (pattern) => pattern.replace(/\*$/, "");

/** `vercel deploy dist` reads this file from the folder. */
function vercelSettings(headers) {
  const folders = Object.keys(headers).filter(isFolder);
  const apart = [...folders.map((pattern) => folderOf(pattern).slice(1)), "\\.well-known/"];
  const elsewhere = `/((?!${apart.join("|")}).*)`;
  const list = (values) => Object.entries(values).map(([key, value]) => ({ key, value }));
  const { "Cache-Control": caching, ...always } = headers["/*"];
  return `${JSON.stringify(
    {
      $schema: "https://openapi.vercel.sh/vercel.json",
      framework: null,
      buildCommand: null,
      installCommand: null,
      outputDirectory: ".",
      // Which of two rules for one header wins is not documented, so none overlap.
      headers: [
        { source: "/(.*)", headers: list(always) },
        { source: elsewhere, headers: list({ "Cache-Control": caching }) },
        {
          source: "/.well-known/(.*)",
          headers: list({ "Content-Type": "application/json" }),
        },
        ...folders.map((pattern) => ({
          source: `${folderOf(pattern)}(.*)`,
          headers: list(headers[pattern]),
        })),
      ],
      // Files come first. What is left is an address inside the app.
      rewrites: [{ source: elsewhere, destination: "/index.html" }],
    },
    null,
    2,
  )}\n`;
}

/** To be included in a `server` block that has the name and certificate. */
function nginxSettings(headers) {
  const { "/*": general, ...folders } = headers;
  // nginx forgets the general headers wherever a special one is added.
  const lines = (values) =>
    Object.entries({ ...general, ...values })
      // Not on errors: a browser would remember for a year that a file is missing.
      .map(([name, value]) => `  add_header ${name} "${value}"${name === "Cache-Control" ? "" : " always"};`)
      .join("\n");
  const locations = Object.entries(folders).map(
    ([pattern, values]) =>
      `location ${folderOf(pattern)} {\n  try_files $uri =404;\n${lines(values)}\n}`,
  );
  return `# Written by scripts/build-web.js. Include it in the server block of the site:
#
#   server {
#     listen 443 ssl;
#     server_name app.example.com;
#     ssl_certificate ...; ssl_certificate_key ...;
#     root /srv/solace/current;   # a link to the folder of the current version
#     include /srv/solace/current-nginx.conf;
#   }
index index.html;
server_tokens off;
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_types application/javascript text/javascript application/json application/wasm font/ttf;

location = /vercel.json { return 404; }
location /.well-known/ { default_type application/json; try_files $uri =404; }

${locations.join("\n\n")}

location / {
  try_files $uri /index.html;
${lines({})}
}
`;
}

module.exports = { nginxSettings, vercelSettings };
