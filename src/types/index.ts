/**
 * Type definitions for View Image MCP Server.
 *
 * These types define the input arguments and output metadata for the view_image tool.
 */
import { z } from 'zod';

/**
 * Zod schema for view_image tool input validation.
 *
 * @remarks
 * Uses refinement to ensure exactly one of filePath or base64Data is provided (XOR validation).
 */
export const ViewImageSchema = z
  .object({
    filePath: z
      .string()
      .optional()
      .describe('Absolute path to an image file. Supports PNG, JPEG, WebP, GIF.'),
    base64Data: z
      .string()
      .optional()
      .describe('Base64-encoded image as a data URI (e.g., "data:image/png;base64,iVBOR...")'),
  })
  .refine((data) => (data.filePath !== undefined) !== (data.base64Data !== undefined), {
    message: 'Exactly one of filePath or base64Data must be provided',
  });

/**
 * Input arguments for the view_image tool.
 *
 * @remarks
 * Exactly one of `filePath` or `base64Data` must be provided.
 * Providing both or neither will result in a validation error.
 */
export type ViewImageArgs = z.infer<typeof ViewImageSchema>;

/**
 * Metadata about a processed image.
 *
 * @remarks
 * This metadata is returned as the first content item in the multipart response.
 */
export interface ImageMetadata {
  /** Image width in pixels. */
  width: number;

  /** Image height in pixels. */
  height: number;

  /**
   * Original image format before any conversion.
   * One of: 'png', 'jpeg', 'webp', 'gif'.
   */
  originalFormat: string;

  /**
   * Original file path (only present when image was loaded from a file path).
   */
  filePath?: string;
}
