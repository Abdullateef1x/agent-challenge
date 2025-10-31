import { MCPServer } from "@mastra/mcp"
import { cryptoAgent } from "../agents";
import { cryptoPriceTool, trendComparisonTool } from "../tools/cryptoTools";

export const server = new MCPServer({
  name: "My Custom Server",
  version: "1.0.0",
  tools: {  cryptoPriceTool, trendComparisonTool },
  agents: { cryptoAgent },
  // workflows: {
  // dataProcessingWorkflow, // this workflow will become tool "run_dataProcessingWorkflow"
  // }
});
