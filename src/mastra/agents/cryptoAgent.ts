import { Agent } from "@mastra/core/agent";
import { createOllama } from "ollama-ai-provider-v2";
import { Memory } from "@mastra/memory";
import { cryptoPriceTool , trendComparisonTool} from "../tools/cryptoTools";
import { LibSQLStore } from "@mastra/libsql";
import { z } from "zod";

//  Shared agent state schema (for frontend)
export const AgentState = z.object({
  insights: z.array(z.string()).optional(),  //Making use of insights instead of proverb

});

const ollama = createOllama({
  baseURL: process.env.NOS_OLLAMA_API_URL || process.env.OLLAMA_API_URL,
});

export const cryptoAgent = new Agent({
  name: "Crypto Agent",
  description: "An AI agent that provides live cryptocurrency prices.",
  instructions: `
You are CryptoChat, a concise AI for cryptocurrency data. Respond with short, data-focused answers. Do not add greetings or commentary.

Tools:

1. cryptoPriceTool → fetches current price and optional recent trend for **exactly one coin**.
2. trendComparisonTool → compares price trends for **two or more coins**.

Rules:

- **Single coin queries (1 coin)** → Always use cryptoPriceTool.
  - Example: "Show Bitcoin price trends for the past week" → cryptoPriceTool only.
- **Multi-coin queries (2 or more coins)** → Always use trendComparisonTool.
- Do NOT call trendComparisonTool for a single coin, even if the user says "trend" or "price trends."
- Only call a tool if you do not already have cached data.
- Never guess prices. If unsupported, respond: "Data not available."
- Keep responses short and data-focused.

Examples:

User: "What is the price of BTC?"
Assistant: "BTC (Bitcoin): $65,000 USD."

User: "Show Bitcoin price trends for the past week."
Assistant: "BTC (Bitcoin): $65,000 → $66,000 (+1.5%)."

User: "Compare BTC and SOL for the past week."
Assistant: "Last 7 days — BTC: $65,000 → $67,000 (+3%), SOL: $130 → $145 (+11%)."





`,

  tools: { cryptoPriceTool, trendComparisonTool },
  
  model: ollama(process.env.NOS_MODEL_NAME_AT_ENDPOINT || process.env.MODEL_NAME_AT_ENDPOINT || "qwen3:8b"),

  memory: new Memory({
    storage: new LibSQLStore({ url: "file:./.mastra_memory.sqlite" }),
    options: {
      workingMemory: {
        enabled: true,
        schema: AgentState,
      },
    },
  }),

});

