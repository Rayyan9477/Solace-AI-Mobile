declare module "sql.js/dist/sql-wasm-browser.js" {
  import type { SqlJsModule } from "../data/webDatabase";

  export default function initSqlJs(options: {
    wasmBinary: ArrayBuffer;
  }): Promise<SqlJsModule>;
}
