/**
 * Service for loading and processing images from file paths or base64 data URIs.
 *
 * @remarks
 * This service handles:
 * - Loading images from absolute file paths
 * - Parsing base64 data URIs
 * - Converting images to PNG format
 * - Extracting image dimensions and format metadata
 *
 * All image formats (PNG, JPEG, WebP, GIF) are converted to PNG for consistent output.
 */
import * as fs from 'fs/promises';
import sharp from 'sharp';

/**
 * Supported image MIME types for base64 data URI input.
 */
const SUPPORTED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;

/**
 * Supported image format names returned by sharp.
 */
const SUPPORTED_FORMATS = ['png', 'jpeg', 'webp', 'gif'] as const;

/**
 * Error thrown when an image file is not found.
 *
 * Note: Subclassing `Error` requires setting the prototype explicitly in the
 * constructor (via `Object.setPrototypeOf(this, new.target.prototype)`) so
 * that `instanceof` checks work correctly across different transpilation
 * targets and runtime environments.
 */
export class ImageNotFoundError extends Error {
  /** The file path that was not found. */
  public readonly filePath: string;

  /**
   * Creates an ImageNotFoundError.
   *
   * @param filePath - The path to the missing file
   */
  constructor(filePath: string) {
    super(`File not found: ${filePath}`);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'ImageNotFoundError';
    this.filePath = filePath;
  }
}

/**
 * Error thrown when file read permission is denied.
 */
export class ImagePermissionDeniedError extends Error {
  /** The file path that could not be read. */
  public readonly filePath: string;

  /**
   * Creates an ImagePermissionDeniedError.
   *
   * @param filePath - The path to the inaccessible file
   */
  constructor(filePath: string) {
    super(`Permission denied: ${filePath}`);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'ImagePermissionDeniedError';
    this.filePath = filePath;
  }
}

/**
 * Error thrown when the base64 data URI format is invalid.
 */
export class InvalidBase64DataError extends Error {
  /**
   * Creates an InvalidBase64DataError.
   *
   * @param reason - Description of what was wrong with the data
   */
  constructor(reason: string) {
    super(`Invalid base64 data URI: ${reason}`);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'InvalidBase64DataError';
  }
}

/**
 * Error thrown when the image format is not supported.
 */
export class UnsupportedFormatError extends Error {
  /** The format that was encountered. */
  public readonly format: string;

  /**
   * Creates an UnsupportedFormatError.
   *
   * @param format - The unsupported format string
   */
  constructor(format: string) {
    super(`Unsupported image format: ${format}`);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'UnsupportedFormatError';
    this.format = format;
  }
}

/**
 * Error thrown when the image data is corrupted or cannot be processed.
 */
export class CorruptedImageError extends Error {
  /**
   * Creates a CorruptedImageError.
   *
   * @param reason - Description of why the image is invalid
   */
  constructor(reason: string) {
    super(`Corrupted image data: ${reason}`);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'CorruptedImageError';
  }
}

/**
 * Service for loading, processing, and converting images.
 *
 * @remarks
 * Uses the `sharp` library for all image processing operations.
 * Converts all supported formats to PNG for consistent output.
 */
export class ImageLoaderService {
  /**
   * Loads an image from an absolute file path.
   *
   * @param filePath - Absolute path to the image file
   * @returns Buffer containing the raw image data
   *
   * @throws ImageNotFoundError - When the file does not exist
   * @throws ImagePermissionDeniedError - When read permission is denied
   */
  public async loadFromPath(filePath: string): Promise<Buffer> {
    try {
      const buffer = await fs.readFile(filePath);
      return buffer;
    } catch (error: unknown) {
      if (this.isNodeError(error)) {
        if (error.code === 'ENOENT') {
          throw new ImageNotFoundError(filePath);
        }
        if (error.code === 'EACCES' || error.code === 'EPERM') {
          throw new ImagePermissionDeniedError(filePath);
        }
      }
      throw error;
    }
  }

  /**
   * Parses and decodes a base64 data URI.
   *
   * @param dataUri - Data URI in format `data:image/TYPE;base64,DATA`
   * @returns Object containing the decoded buffer and MIME type
   *
   * @throws InvalidBase64DataError - When the data URI format is invalid
   * @throws UnsupportedFormatError - When the MIME type is not supported
   */
  public loadFromBase64(dataUri: string): { buffer: Buffer; mimeType: string } {
    const match = dataUri.match(/^data:(image\/\w+);base64,(.+)$/);

    if (!match) {
      throw new InvalidBase64DataError(
        'Expected format: data:image/TYPE;base64,DATA'
      );
    }

    const [, mimeType, base64Data] = match;

    if (!this.isSupportedMimeType(mimeType)) {
      throw new UnsupportedFormatError(
        `MIME type ${mimeType}. Supported: ${SUPPORTED_MIME_TYPES.join(', ')}`
      );
    }

    try {
      const buffer = Buffer.from(base64Data, 'base64');

      // Validate that the buffer is non-empty
      if (buffer.length === 0) {
        throw new InvalidBase64DataError('Empty image data');
      }

      return { buffer, mimeType };
    } catch (error: unknown) {
      if (error instanceof InvalidBase64DataError) {
        throw error;
      }
      throw new InvalidBase64DataError('Failed to decode base64 data');
    }
  }

  /**
   * Converts an image buffer to PNG format.
   *
   * @param buffer - Buffer containing the image data
   * @param format - Current format of the image (png, jpeg, webp, gif)
   * @returns Buffer containing PNG image data
   *
   * @remarks
   * Returns the buffer unchanged if already in PNG format.
   * Uses sharp for format conversion.
   *
   * @throws CorruptedImageError - When the image data cannot be processed
   */
  public async convertToPng(buffer: Buffer, format: string): Promise<Buffer> {
    if (format === 'png') {
      // Still validate the PNG by processing through sharp
      try {
        return await sharp(buffer).png().toBuffer();
      } catch (error: unknown) {
        throw new CorruptedImageError(this.getErrorMessage(error));
      }
    }

    try {
      return await sharp(buffer).png().toBuffer();
    } catch (error: unknown) {
      throw new CorruptedImageError(this.getErrorMessage(error));
    }
  }

  /**
   * Extracts width and height dimensions from an image buffer.
   *
   * @param buffer - Buffer containing the image data
   * @returns Object with width and height in pixels
   *
   * @throws CorruptedImageError - When dimensions cannot be extracted
   */
  public async getDimensions(buffer: Buffer): Promise<{ width: number; height: number }> {
    try {
      const metadata = await sharp(buffer).metadata();

      if (!metadata.width || !metadata.height) {
        throw new CorruptedImageError('Missing dimension metadata');
      }

      return {
        width: metadata.width,
        height: metadata.height,
      };
    } catch (error: unknown) {
      if (error instanceof CorruptedImageError) {
        throw error;
      }
      throw new CorruptedImageError(this.getErrorMessage(error));
    }
  }

  /**
   * Detects the format of an image from its buffer.
   *
   * @param buffer - Buffer containing the image data
   * @returns Format string: 'png', 'jpeg', 'webp', or 'gif'
   *
   * @throws CorruptedImageError - When format cannot be detected
   * @throws UnsupportedFormatError - When the detected format is not supported
   */
  public async detectFormat(buffer: Buffer): Promise<string> {
    try {
      const metadata = await sharp(buffer).metadata();

      if (!metadata.format) {
        throw new CorruptedImageError('Unable to detect image format');
      }

      if (!this.isSupportedFormat(metadata.format)) {
        throw new UnsupportedFormatError(metadata.format);
      }

      return metadata.format;
    } catch (error: unknown) {
      if (error instanceof CorruptedImageError || error instanceof UnsupportedFormatError) {
        throw error;
      }
      throw new CorruptedImageError(this.getErrorMessage(error));
    }
  }

  /**
   * Type guard to check if a MIME type is supported.
   *
   * @param mimeType - MIME type string to check
   * @returns True if the MIME type is supported
   */
  private isSupportedMimeType(mimeType: string): mimeType is (typeof SUPPORTED_MIME_TYPES)[number] {
    return (SUPPORTED_MIME_TYPES as readonly string[]).includes(mimeType);
  }

  /**
   * Type guard to check if a format is supported.
   *
   * @param format - Format string to check
   * @returns True if the format is supported
   */
  private isSupportedFormat(format: string): format is (typeof SUPPORTED_FORMATS)[number] {
    return (SUPPORTED_FORMATS as readonly string[]).includes(format);
  }

  /**
   * Type guard to check if an error is a Node.js system error.
   *
   * @param error - Error to check
   * @returns True if error has a code property
   */
  private isNodeError(error: unknown): error is NodeJS.ErrnoException {
    return error instanceof Error && 'code' in error;
  }

  /**
   * Extracts a message from an unknown error.
   *
   * @param error - Unknown error value
   * @returns Error message string
   */
  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  }
}
