import "server-only";

import { Mastra } from "@mastra/core/mastra";
import { cryptoAgent } from "./agents";
import { ConsoleLogger, LogLevel } from "@mastra/core/logger";
import { server } from "./mcp";
import { LibSQLStore } from "@mastra/libsql";

const LOG_LEVEL = (process.env.LOG_LEVEL as LogLevel) || "info";

export const mastra = new Mastra({
  agents: {
    cryptoAgent,
  },
  mcpServers: {
    server,
  },
  storage: new LibSQLStore({ url: ":memory:" }),
  logger: new ConsoleLogger({
    level: LOG_LEVEL,
  }),
});

export async function getMastra() {
  return mastra;
}
