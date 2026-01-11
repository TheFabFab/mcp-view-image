/**
 * View Image MCP Server implementation.
 *
 * This server provides a single MCP tool for AI agents to view and analyze images.
 * Images are converted to PNG format for consistent output.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { ImageLoaderService } from '../services/ImageLoaderService';
import type { ImageMetadata, ViewImageArgs } from '../types';
import { ViewImageSchema } from '../types';

/**
 * Assertive tool description to direct AI agents to use this tool.
 */
const VIEW_IMAGE_DESCRIPTION = `USE THIS TOOL TO VIEW AND ANALYZE IMAGES. When you need to see the contents of an image file or analyze image data, you MUST use this tool. Do not attempt to describe images without first viewing them through this tool.

Accepts either:
- filePath: Absolute path to an image file (PNG, JPEG, WebP, GIF)
- base64Data: Base64-encoded image as data URI (e.g., "data:image/png;base64,...")

Returns the image in viewable format with metadata (dimensions, format). Always use this tool before describing or analyzing any image content.`;

/**
 * Logger interface for ViewImageMcpServer.
 */
export interface McpServerLogger {
  /** Log informational messages. */
  info(message: string, ...args: unknown[]): void;
  /** Log error messages. */
  error(message: string, ...args: unknown[]): void;
}

/**
 * Configuration options for ViewImageMcpServer.
 */
export interface ViewImageMcpServerOptions {
  /** Optional logger instance (defaults to console.error-based logging). */
  logger?: McpServerLogger;
  /** Optional transport for MCP communication (defaults to StdioServerTransport). */
  transport?: StdioServerTransport;
  /** Optional ImageLoaderService (defaults to new instance). */
  imageLoaderService?: ImageLoaderService;
}

/**
 * Content item type for text content in MCP responses.
 */
interface TextContent {
  type: 'text';
  mimeType?: string;
  text: string;
}

/**
 * Content item type for image content in MCP responses.
 */
interface ImageContent {
  type: 'image';
  mimeType: 'image/png';
  data: string;
}

/**
 * Successful response from the view_image tool.
 */
interface ViewImageSuccessResponse {
  content: [TextContent, ImageContent];
}

/**
 * Error response from the view_image tool.
 */
interface ViewImageErrorResponse {
  isError: true;
  content: [{ type: 'text'; text: string }];
}

/**
 * MCP Server that exposes image viewing functionality as a tool.
 *
 * @remarks
 * The server provides a single tool `view_image` that:
 * - Accepts images via file path or base64 data URI
 * - Converts all images to PNG format
 * - Returns multipart content with metadata and image data
 *
 * Output format matches the main project's `getPage` tool exactly.
 */
export class ViewImageMcpServer {
  private readonly server: McpServer;
  private readonly transport: StdioServerTransport;
  private readonly imageLoaderService: ImageLoaderService;
  private readonly logger: McpServerLogger;

  /**
   * Creates a new ViewImageMcpServer instance.
   *
   * @param options - Optional configuration options
   */
  constructor(options: ViewImageMcpServerOptions = {}) {
    this.imageLoaderService = options.imageLoaderService ?? new ImageLoaderService();
    this.transport = options.transport ?? new StdioServerTransport();
    this.logger = options.logger ?? {
      info: (msg: string, ...args: unknown[]) =>
        console.error(`[ViewImageMcpServer] INFO: ${msg}`, ...args),
      error: (msg: string, ...args: unknown[]) =>
        console.error(`[ViewImageMcpServer] ERROR: ${msg}`, ...args),
    };

    this.server = new McpServer({
      name: 'view-image',
      version: '1.0.0',
    });

    this.registerTools();
  }

  /**
   * Registers the view_image tool with the MCP server.
   */
  private registerTools(): void {
    this.registerViewImageTool();
  }

  /**
   * Registers the view_image tool.
   *
   * @remarks
   * The tool accepts either a file path or base64 data URI (XOR validation).
   * Returns multipart content with metadata JSON and PNG image data.
   */
  private registerViewImageTool(): void {
    // Handler for the view_image tool
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handler = async (params: unknown): Promise<ViewImageSuccessResponse | ViewImageErrorResponse> => {
      return this.handleViewImage(params);
    };

    // Cast to any to work around MCP SDK type inference issues (TS2589)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (this.server.registerTool as any)(
      'view_image',
      {
        description: VIEW_IMAGE_DESCRIPTION,
        inputSchema: {
          filePath: z
            .string()
            .optional()
            .describe('Absolute path to an image file. Supports PNG, JPEG, WebP, GIF.'),
          base64Data: z
            .string()
            .optional()
            .describe(
              'Base64-encoded image as a data URI (e.g., "data:image/png;base64,iVBOR...")'
            ),
        },
      },
      handler
    );
  }

  /**
   * Handles a view_image tool request.
   *
   * @remarks
   * This method is exposed publicly to allow unit testing of the handler logic
   * without going through the MCP transport layer.
   *
   * @param params - Raw input parameters (will be validated by Zod)
   * @returns Success response with image data or error response
   */
  public async handleViewImage(
    params: unknown
  ): Promise<ViewImageSuccessResponse | ViewImageErrorResponse> {
    // Validate input using Zod schema
    const parseResult = ViewImageSchema.safeParse(params);
    if (!parseResult.success) {
      return this.createErrorResponse(parseResult.error.issues[0]?.message ?? 'Invalid input');
    }

    const args = parseResult.data as ViewImageArgs;

    try {
      return await this.processImage(args);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to process image: ${errorMessage}`);
      return this.createErrorResponse(errorMessage);
    }
  }

  /**
   * Processes an image from file path or base64 data.
   *
   * @param args - Validated input arguments
   * @returns Multipart response with metadata and image data
   */
  private async processImage(args: ViewImageArgs): Promise<ViewImageSuccessResponse> {
    let imageBuffer: Buffer;
    let originalFormat: string;
    let filePath: string | undefined;

    if (args.filePath) {
      // Load from file path
      filePath = args.filePath;
      imageBuffer = await this.imageLoaderService.loadFromPath(args.filePath);
      originalFormat = await this.imageLoaderService.detectFormat(imageBuffer);
    } else if (args.base64Data) {
      // Load from base64 data URI
      const result = this.imageLoaderService.loadFromBase64(args.base64Data);
      imageBuffer = result.buffer;
      // Extract format from MIME type (e.g., "image/jpeg" -> "jpeg")
      originalFormat = result.mimeType.split('/')[1];
    } else {
      // This should never happen due to Zod validation, but TypeScript needs it
      throw new Error('Exactly one of filePath or base64Data must be provided');
    }

    // Convert to PNG
    const pngBuffer = await this.imageLoaderService.convertToPng(imageBuffer, originalFormat);

    // Get dimensions
    const dimensions = await this.imageLoaderService.getDimensions(pngBuffer);

    // Build metadata
    const metadata: ImageMetadata = {
      width: dimensions.width,
      height: dimensions.height,
      originalFormat,
      ...(filePath && { filePath }),
    };

    // Return multipart content matching getPage format exactly
    return {
      content: [
        {
          type: 'text',
          mimeType: 'application/json',
          text: JSON.stringify(metadata),
        },
        {
          type: 'image',
          mimeType: 'image/png',
          data: pngBuffer.toString('base64'),
        },
      ],
    };
  }

  /**
   * Creates an error response in the standard MCP format.
   *
   * @param message - Error message to include
   * @returns Error response object
   */
  private createErrorResponse(message: string): ViewImageErrorResponse {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `Error: ${message}`,
        },
      ],
    };
  }

  /**
   * Starts the MCP server.
   *
   * @remarks
   * Connects to the stdio transport for MCP communication.
   */
  public async start(): Promise<void> {
    await this.server.connect(this.transport);
    this.logger.info('View Image MCP server is running over stdio transport.');
  }

  /**
   * Gets the underlying MCP server instance.
   *
   * @returns The MCP server instance
   */
  public getServer(): McpServer {
    return this.server;
  }
}
