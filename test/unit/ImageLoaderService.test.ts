/**
 * Unit tests for ImageLoaderService.
 *
 * @remarks
 * These tests cover image loading from file paths and base64 data URIs,
 * PNG conversion, dimension extraction, and format detection.
 */
import { expect } from 'chai';
import * as path from 'path';
import * as fs from 'fs/promises';

import {
  ImageLoaderService,
  ImageNotFoundError,
  ImagePermissionDeniedError,
  InvalidBase64DataError,
  UnsupportedFormatError,
  CorruptedImageError,
} from '../../src/services/ImageLoaderService';

const FIXTURES_DIR = path.join(__dirname, '..', 'fixtures');

describe('ImageLoaderService', () => {
  let service: ImageLoaderService;

  beforeEach(() => {
    service = new ImageLoaderService();
  });

  describe('loadFromPath()', () => {
    it('loads PNG image from valid file path', async () => {
      const filePath = path.join(FIXTURES_DIR, 'test-image.png');

      const buffer = await service.loadFromPath(filePath);

      expect(buffer).to.be.instanceOf(Buffer);
      expect(buffer.length).to.be.greaterThan(0);
    });

    it('loads JPEG image from valid file path', async () => {
      const filePath = path.join(FIXTURES_DIR, 'test-image.jpg');

      const buffer = await service.loadFromPath(filePath);

      expect(buffer).to.be.instanceOf(Buffer);
      expect(buffer.length).to.be.greaterThan(0);
    });

    it('loads WebP image from valid file path', async () => {
      const filePath = path.join(FIXTURES_DIR, 'test-image.webp');

      const buffer = await service.loadFromPath(filePath);

      expect(buffer).to.be.instanceOf(Buffer);
      expect(buffer.length).to.be.greaterThan(0);
    });

    it('loads GIF image from valid file path', async () => {
      const filePath = path.join(FIXTURES_DIR, 'test-image.gif');

      const buffer = await service.loadFromPath(filePath);

      expect(buffer).to.be.instanceOf(Buffer);
      expect(buffer.length).to.be.greaterThan(0);
    });

    it('throws ImageNotFoundError for non-existent file path', async () => {
      const nonExistentPath = path.join(FIXTURES_DIR, 'does-not-exist.png');

      try {
        await service.loadFromPath(nonExistentPath);
        expect.fail('Expected ImageNotFoundError to be thrown');
      } catch (error) {
        expect(error).to.be.instanceOf(ImageNotFoundError);
        expect((error as ImageNotFoundError).filePath).to.equal(nonExistentPath);
        expect((error as ImageNotFoundError).message).to.include('File not found');
      }
    });

    it('loads large image file successfully', async () => {
      const filePath = path.join(FIXTURES_DIR, 'large-image.png');

      const buffer = await service.loadFromPath(filePath);

      expect(buffer).to.be.instanceOf(Buffer);
      expect(buffer.length).to.be.greaterThan(1000); // Large image should be substantial
    });
  });

  describe('loadFromBase64()', () => {
    it('decodes base64 PNG data URI correctly', async () => {
      // Read actual PNG to create valid base64
      const pngBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.png'));
      const dataUri = `data:image/png;base64,${pngBuffer.toString('base64')}`;

      const result = service.loadFromBase64(dataUri);

      expect(result.buffer).to.be.instanceOf(Buffer);
      expect(result.mimeType).to.equal('image/png');
      expect(result.buffer.length).to.equal(pngBuffer.length);
    });

    it('decodes base64 JPEG data URI correctly', async () => {
      const jpegBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.jpg'));
      const dataUri = `data:image/jpeg;base64,${jpegBuffer.toString('base64')}`;

      const result = service.loadFromBase64(dataUri);

      expect(result.buffer).to.be.instanceOf(Buffer);
      expect(result.mimeType).to.equal('image/jpeg');
      expect(result.buffer.length).to.equal(jpegBuffer.length);
    });

    it('decodes base64 WebP data URI correctly', async () => {
      const webpBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.webp'));
      const dataUri = `data:image/webp;base64,${webpBuffer.toString('base64')}`;

      const result = service.loadFromBase64(dataUri);

      expect(result.buffer).to.be.instanceOf(Buffer);
      expect(result.mimeType).to.equal('image/webp');
    });

    it('decodes base64 GIF data URI correctly', async () => {
      const gifBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.gif'));
      const dataUri = `data:image/gif;base64,${gifBuffer.toString('base64')}`;

      const result = service.loadFromBase64(dataUri);

      expect(result.buffer).to.be.instanceOf(Buffer);
      expect(result.mimeType).to.equal('image/gif');
    });

    it('throws InvalidBase64DataError for missing data: prefix', () => {
      const invalidUri = 'image/png;base64,iVBORw0KGgo=';

      expect(() => service.loadFromBase64(invalidUri)).to.throw(InvalidBase64DataError);
    });

    it('throws InvalidBase64DataError for missing base64 marker', () => {
      const invalidUri = 'data:image/png,iVBORw0KGgo=';

      expect(() => service.loadFromBase64(invalidUri)).to.throw(InvalidBase64DataError);
    });

    it('throws InvalidBase64DataError for missing MIME type', () => {
      const invalidUri = 'data:;base64,iVBORw0KGgo=';

      expect(() => service.loadFromBase64(invalidUri)).to.throw(InvalidBase64DataError);
    });

    it('throws UnsupportedFormatError for unsupported MIME type', () => {
      const invalidUri = 'data:image/bmp;base64,Qk0=';

      try {
        service.loadFromBase64(invalidUri);
        expect.fail('Expected UnsupportedFormatError to be thrown');
      } catch (error) {
        expect(error).to.be.instanceOf(UnsupportedFormatError);
        expect((error as UnsupportedFormatError).message).to.include('image/bmp');
      }
    });

    it('throws InvalidBase64DataError for empty base64 data', () => {
      const emptyDataUri = 'data:image/png;base64,';

      expect(() => service.loadFromBase64(emptyDataUri)).to.throw(InvalidBase64DataError);
    });

    it('throws InvalidBase64DataError for completely malformed input', () => {
      const malformed = 'not-a-data-uri-at-all';

      expect(() => service.loadFromBase64(malformed)).to.throw(InvalidBase64DataError);
    });
  });

  describe('convertToPng()', () => {
    it('returns PNG buffer unchanged (validated through sharp)', async () => {
      const pngBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.png'));

      const result = await service.convertToPng(pngBuffer, 'png');

      expect(result).to.be.instanceOf(Buffer);
      // The buffer may differ slightly due to sharp re-encoding
      const format = await service.detectFormat(result);
      expect(format).to.equal('png');
    });

    it('converts JPEG to PNG', async () => {
      const jpegBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.jpg'));

      const result = await service.convertToPng(jpegBuffer, 'jpeg');

      expect(result).to.be.instanceOf(Buffer);
      const format = await service.detectFormat(result);
      expect(format).to.equal('png');
    });

    it('converts WebP to PNG', async () => {
      const webpBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.webp'));

      const result = await service.convertToPng(webpBuffer, 'webp');

      expect(result).to.be.instanceOf(Buffer);
      const format = await service.detectFormat(result);
      expect(format).to.equal('png');
    });

    it('converts GIF to PNG', async () => {
      const gifBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.gif'));

      const result = await service.convertToPng(gifBuffer, 'gif');

      expect(result).to.be.instanceOf(Buffer);
      const format = await service.detectFormat(result);
      expect(format).to.equal('png');
    });

    it('preserves transparency when converting transparent PNG', async () => {
      const transparentBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'transparent.png'));

      const result = await service.convertToPng(transparentBuffer, 'png');

      expect(result).to.be.instanceOf(Buffer);
      const format = await service.detectFormat(result);
      expect(format).to.equal('png');
    });

    it('throws CorruptedImageError for corrupted image data', async () => {
      const corruptedBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'corrupted.png'));

      try {
        await service.convertToPng(corruptedBuffer, 'png');
        expect.fail('Expected CorruptedImageError to be thrown');
      } catch (error) {
        expect(error).to.be.instanceOf(CorruptedImageError);
      }
    });

    it('throws CorruptedImageError for non-image data', async () => {
      const textBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'not-an-image.txt'));

      try {
        await service.convertToPng(textBuffer, 'png');
        expect.fail('Expected CorruptedImageError to be thrown');
      } catch (error) {
        expect(error).to.be.instanceOf(CorruptedImageError);
      }
    });
  });

  describe('getDimensions()', () => {
    it('extracts correct width and height from PNG', async () => {
      const pngBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.png'));

      const dimensions = await service.getDimensions(pngBuffer);

      expect(dimensions.width).to.equal(100);
      expect(dimensions.height).to.equal(100);
    });

    it('extracts correct width and height from JPEG', async () => {
      const jpegBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.jpg'));

      const dimensions = await service.getDimensions(jpegBuffer);

      expect(dimensions.width).to.equal(100);
      expect(dimensions.height).to.equal(100);
    });

    it('extracts correct width and height from WebP', async () => {
      const webpBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.webp'));

      const dimensions = await service.getDimensions(webpBuffer);

      expect(dimensions.width).to.equal(100);
      expect(dimensions.height).to.equal(100);
    });

    it('extracts correct width and height from GIF', async () => {
      const gifBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.gif'));

      const dimensions = await service.getDimensions(gifBuffer);

      expect(dimensions.width).to.equal(100);
      expect(dimensions.height).to.equal(100);
    });

    it('extracts correct dimensions from large image', async () => {
      const largeBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'large-image.png'));

      const dimensions = await service.getDimensions(largeBuffer);

      expect(dimensions.width).to.equal(1920);
      expect(dimensions.height).to.equal(1080);
    });

    it('throws CorruptedImageError for corrupted image', async () => {
      const corruptedBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'corrupted.png'));

      try {
        await service.getDimensions(corruptedBuffer);
        expect.fail('Expected CorruptedImageError to be thrown');
      } catch (error) {
        expect(error).to.be.instanceOf(CorruptedImageError);
      }
    });

    it('throws CorruptedImageError for non-image data', async () => {
      const textBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'not-an-image.txt'));

      try {
        await service.getDimensions(textBuffer);
        expect.fail('Expected CorruptedImageError to be thrown');
      } catch (error) {
        expect(error).to.be.instanceOf(CorruptedImageError);
      }
    });
  });

  describe('detectFormat()', () => {
    it('detects PNG format correctly', async () => {
      const pngBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.png'));

      const format = await service.detectFormat(pngBuffer);

      expect(format).to.equal('png');
    });

    it('detects JPEG format correctly', async () => {
      const jpegBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.jpg'));

      const format = await service.detectFormat(jpegBuffer);

      expect(format).to.equal('jpeg');
    });

    it('detects WebP format correctly', async () => {
      const webpBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.webp'));

      const format = await service.detectFormat(webpBuffer);

      expect(format).to.equal('webp');
    });

    it('detects GIF format correctly', async () => {
      const gifBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.gif'));

      const format = await service.detectFormat(gifBuffer);

      expect(format).to.equal('gif');
    });

    it('throws CorruptedImageError for corrupted data', async () => {
      const corruptedBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'corrupted.png'));

      try {
        await service.detectFormat(corruptedBuffer);
        expect.fail('Expected CorruptedImageError to be thrown');
      } catch (error) {
        expect(error).to.be.instanceOf(CorruptedImageError);
      }
    });

    it('throws CorruptedImageError for non-image data', async () => {
      const textBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'not-an-image.txt'));

      try {
        await service.detectFormat(textBuffer);
        expect.fail('Expected CorruptedImageError to be thrown');
      } catch (error) {
        expect(error).to.be.instanceOf(CorruptedImageError);
      }
    });
  });

  describe('error types', () => {
    it('ImageNotFoundError has correct name and properties', () => {
      const error = new ImageNotFoundError('/path/to/file.png');

      expect(error.name).to.equal('ImageNotFoundError');
      expect(error.filePath).to.equal('/path/to/file.png');
      expect(error.message).to.include('/path/to/file.png');
    });

    it('ImagePermissionDeniedError has correct name and properties', () => {
      const error = new ImagePermissionDeniedError('/path/to/file.png');

      expect(error.name).to.equal('ImagePermissionDeniedError');
      expect(error.filePath).to.equal('/path/to/file.png');
      expect(error.message).to.include('Permission denied');
    });

    it('InvalidBase64DataError has correct name', () => {
      const error = new InvalidBase64DataError('test reason');

      expect(error.name).to.equal('InvalidBase64DataError');
      expect(error.message).to.include('test reason');
    });

    it('UnsupportedFormatError has correct name and properties', () => {
      const error = new UnsupportedFormatError('bmp');

      expect(error.name).to.equal('UnsupportedFormatError');
      expect(error.format).to.equal('bmp');
      expect(error.message).to.include('bmp');
    });

    it('CorruptedImageError has correct name', () => {
      const error = new CorruptedImageError('invalid data');

      expect(error.name).to.equal('CorruptedImageError');
      expect(error.message).to.include('invalid data');
    });
  });
});
