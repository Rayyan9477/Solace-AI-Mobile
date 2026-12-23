declare module "sql.js/dist/sql-wasm-browser.js" {
  import type { SqlJsModule } from "../data/webDatabase";

  export default function initSqlJs(options: {
    locateFile: (file: string) => string;
  }): Promise<SqlJsModule>;
}
