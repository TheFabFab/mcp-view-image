/**
 * Entry point for the View Image MCP Server.
 *
 * This server provides image viewing and format conversion capabilities
 * via MCP stdio protocol for AI agents.
 */
import { ViewImageMcpServer } from './server/ViewImageMcpServer';

/**
 * Bootstrap the View Image MCP Server.
 *
 * @remarks
 * This function:
 * 1. Creates a new ViewImageMcpServer instance
 * 2. Starts the MCP server with stdio transport
 */
const bootstrap = async (): Promise<void> => {
  const server = new ViewImageMcpServer();
  await server.start();
};

void bootstrap().catch((error: unknown) => {
  console.error('Failed to start View Image MCP server:', error);
  process.exit(1);
});
