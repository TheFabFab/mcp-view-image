/**
 * Unit tests for ViewImageMcpServer.
 *
 * @remarks
 * These tests cover the MCP tool registration, input validation,
 * successful image processing, and error response format.
 */
import { expect } from 'chai';
import * as sinon from 'sinon';
import * as path from 'path';
import * as fs from 'fs/promises';

import { ViewImageMcpServer } from '../../src/server/ViewImageMcpServer';
import { ImageLoaderService } from '../../src/services/ImageLoaderService';
import { ViewImageSchema } from '../../src/types';

const FIXTURES_DIR = path.join(__dirname, '..', 'fixtures');

describe('ViewImageMcpServer', () => {
  let server: ViewImageMcpServer;
  let mockLogger: { info: sinon.SinonStub; error: sinon.SinonStub };
  let imageLoaderService: ImageLoaderService;

  beforeEach(() => {
    mockLogger = {
      info: sinon.stub(),
      error: sinon.stub(),
    };
    imageLoaderService = new ImageLoaderService();
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('constructor', () => {
    it('creates server with default options', () => {
      server = new ViewImageMcpServer({ logger: mockLogger });
      const mcpServer = server.getServer();

      expect(mcpServer).to.exist;
    });

    it('creates server with custom ImageLoaderService', () => {
      const customService = new ImageLoaderService();
      server = new ViewImageMcpServer({
        logger: mockLogger,
        imageLoaderService: customService,
      });

      expect(server.getServer()).to.exist;
    });
  });

  describe('ViewImageSchema validation', () => {
    it('rejects when both filePath and base64Data are provided', () => {
      const result = ViewImageSchema.safeParse({
        filePath: '/some/path.png',
        base64Data: 'data:image/png;base64,abc123',
      });

      expect(result.success).to.be.false;
      if (!result.success) {
        expect(result.error.issues[0].message).to.include('Exactly one');
      }
    });

    it('rejects when neither filePath nor base64Data are provided', () => {
      const result = ViewImageSchema.safeParse({});

      expect(result.success).to.be.false;
      if (!result.success) {
        expect(result.error.issues[0].message).to.include('Exactly one');
      }
    });

    it('accepts when only filePath is provided', () => {
      const result = ViewImageSchema.safeParse({
        filePath: '/some/path.png',
      });

      expect(result.success).to.be.true;
    });

    it('accepts when only base64Data is provided', () => {
      const result = ViewImageSchema.safeParse({
        base64Data: 'data:image/png;base64,abc123',
      });

      expect(result.success).to.be.true;
    });
  });

  describe('processImage() via handleViewImage()', () => {
    beforeEach(() => {
      server = new ViewImageMcpServer({
        logger: mockLogger,
        imageLoaderService,
      });
    });

    describe('successful image processing', () => {
      it('returns multipart content with metadata and image for file path', async () => {
        const filePath = path.join(FIXTURES_DIR, 'test-image.png');
        const result = await server.handleViewImage({ filePath });

        // Should have content array with exactly 2 items
        expect(result).to.have.property('content').that.is.an('array').with.lengthOf(2);
        expect(result).to.not.have.property('isError');

        const content = result.content;
        // First item: metadata as JSON text
        expect(content[0]).to.have.property('type', 'text');
        expect(content[0]).to.have.property('mimeType', 'application/json');
        expect(content[0]).to.have.property('text').that.is.a('string');

        // Parse and validate metadata
        const metadata = JSON.parse((content[0] as { text: string }).text);
        expect(metadata).to.have.property('width').that.is.a('number');
        expect(metadata).to.have.property('height').that.is.a('number');
        expect(metadata).to.have.property('originalFormat', 'png');
        expect(metadata).to.have.property('filePath', filePath);

        // Second item: PNG image data
        expect(content[1]).to.have.property('type', 'image');
        expect(content[1]).to.have.property('mimeType', 'image/png');
        expect(content[1]).to.have.property('data').that.is.a('string');
        // Verify it's valid base64
        expect(() => Buffer.from((content[1] as { data: string }).data, 'base64')).to.not.throw();
      });

      it('returns multipart content with metadata and image for base64 data', async () => {
        // Load actual PNG to create valid base64
        const pngBuffer = await fs.readFile(path.join(FIXTURES_DIR, 'test-image.png'));
        const base64Data = `data:image/png;base64,${pngBuffer.toString('base64')}`;

        const result = await server.handleViewImage({ base64Data });

        // Should have content array with exactly 2 items
        expect(result).to.have.property('content').that.is.an('array').with.lengthOf(2);
        expect(result).to.not.have.property('isError');

        const content = result.content;
        // First item: metadata as JSON text
        expect(content[0]).to.have.property('type', 'text');
        expect(content[0]).to.have.property('mimeType', 'application/json');

        // Parse and validate metadata - should NOT have filePath for base64 input
        const metadata = JSON.parse((content[0] as { text: string }).text);
        expect(metadata).to.have.property('width').that.is.a('number');
        expect(metadata).to.have.property('height').that.is.a('number');
        expect(metadata).to.have.property('originalFormat', 'png');
        expect(metadata).to.not.have.property('filePath');

        // Second item: PNG image data
        expect(content[1]).to.have.property('type', 'image');
        expect(content[1]).to.have.property('mimeType', 'image/png');
      });

      it('metadata contains correct width and height for PNG', async () => {
        const filePath = path.join(FIXTURES_DIR, 'test-image.png');
        const result = await server.handleViewImage({ filePath });

        const metadata = JSON.parse((result.content[0] as { text: string }).text);

        // Test fixtures are 100x100 pixels
        expect(metadata.width).to.equal(100);
        expect(metadata.height).to.equal(100);
      });

      it('metadata contains correct width and height for JPEG', async () => {
        const filePath = path.join(FIXTURES_DIR, 'test-image.jpg');
        const result = await server.handleViewImage({ filePath });

        const metadata = JSON.parse((result.content[0] as { text: string }).text);

        expect(metadata.width).to.equal(100);
        expect(metadata.height).to.equal(100);
        expect(metadata.originalFormat).to.equal('jpeg');
      });

      it('converts JPEG to PNG in output', async () => {
        const filePath = path.join(FIXTURES_DIR, 'test-image.jpg');
        const result = await server.handleViewImage({ filePath });

        const content = result.content;

        // Output should be PNG regardless of input format
        expect(content[1]).to.have.property('mimeType', 'image/png');

        // Metadata should record original format
        const metadata = JSON.parse((content[0] as { text: string }).text);
        expect(metadata.originalFormat).to.equal('jpeg');
      });

      it('handles WebP images correctly', async () => {
        const filePath = path.join(FIXTURES_DIR, 'test-image.webp');
        const result = await server.handleViewImage({ filePath });

        const content = result.content;
        const metadata = JSON.parse((content[0] as { text: string }).text);

        expect(metadata.originalFormat).to.equal('webp');
        expect(content[1]).to.have.property('mimeType', 'image/png');
      });

      it('handles GIF images correctly', async () => {
        const filePath = path.join(FIXTURES_DIR, 'test-image.gif');
        const result = await server.handleViewImage({ filePath });

        const content = result.content;
        const metadata = JSON.parse((content[0] as { text: string }).text);

        expect(metadata.originalFormat).to.equal('gif');
        expect(content[1]).to.have.property('mimeType', 'image/png');
      });

      it('handles large images successfully', async () => {
        const filePath = path.join(FIXTURES_DIR, 'large-image.png');
        const result = await server.handleViewImage({ filePath });

        expect(result).to.have.property('content').that.is.an('array').with.lengthOf(2);
        expect(result).to.not.have.property('isError');

        const metadata = JSON.parse((result.content[0] as { text: string }).text);
        expect(metadata.width).to.equal(1920);
        expect(metadata.height).to.equal(1080);
      });

      it('handles transparent PNG correctly', async () => {
        const filePath = path.join(FIXTURES_DIR, 'transparent.png');
        const result = await server.handleViewImage({ filePath });

        expect(result).to.have.property('content').that.is.an('array').with.lengthOf(2);
        expect(result).to.not.have.property('isError');
      });
    });

    describe('error response format', () => {
      it('error response has isError: true for non-existent file', async () => {
        const result = await server.handleViewImage({
          filePath: '/nonexistent/path/to/image.png',
        });

        expect(result).to.have.property('isError', true);
      });

      it('error response has correct content structure', async () => {
        const result = await server.handleViewImage({
          filePath: '/nonexistent/path/to/image.png',
        });

        expect(result).to.have.property('content').that.is.an('array').with.lengthOf(1);
        const content = result.content;
        expect(content[0]).to.have.property('type', 'text');
        expect(content[0]).to.have.property('text').that.is.a('string');
      });

      it('returns error for non-existent file', async () => {
        const result = await server.handleViewImage({
          filePath: '/nonexistent/path/to/image.png',
        });

        expect(result).to.have.property('isError', true);
        const errorText = (result.content[0] as { text: string }).text;
        expect(errorText).to.include('Error:');
        expect(errorText).to.include('File not found');
      });

      it('returns error for invalid base64 data', async () => {
        const result = await server.handleViewImage({
          base64Data: 'not-a-valid-data-uri',
        });

        expect(result).to.have.property('isError', true);
        const errorText = (result.content[0] as { text: string }).text;
        expect(errorText).to.include('Error:');
        expect(errorText).to.include('Invalid base64');
      });

      it('returns error for corrupted image data', async () => {
        const corruptedBuffer = await fs.readFile(
          path.join(FIXTURES_DIR, 'corrupted.png')
        );
        const base64Data = `data:image/png;base64,${corruptedBuffer.toString('base64')}`;

        const result = await server.handleViewImage({ base64Data });

        expect(result).to.have.property('isError', true);
      });

      it('logs error when processing fails', async () => {
        await server.handleViewImage({
          filePath: '/nonexistent/path/to/image.png',
        });

        expect(mockLogger.error.calledOnce).to.be.true;
        expect(mockLogger.error.firstCall.args[0]).to.include('Failed to process image');
      });
    });

    describe('input validation via handleViewImage()', () => {
      it('returns error when both filePath and base64Data are provided', async () => {
        const result = await server.handleViewImage({
          filePath: '/some/path.png',
          base64Data: 'data:image/png;base64,abc123',
        });

        expect(result).to.have.property('isError', true);
        const errorText = (result.content[0] as { text: string }).text;
        expect(errorText).to.include('Error:');
        expect(errorText).to.include('Exactly one');
      });

      it('returns error when neither filePath nor base64Data are provided', async () => {
        const result = await server.handleViewImage({});

        expect(result).to.have.property('isError', true);
        const errorText = (result.content[0] as { text: string }).text;
        expect(errorText).to.include('Error:');
        expect(errorText).to.include('Exactly one');
      });
    });
  });

  describe('getServer()', () => {
    it('returns the underlying MCP server instance', () => {
      server = new ViewImageMcpServer({ logger: mockLogger });
      const mcpServer = server.getServer();

      expect(mcpServer).to.exist;
      expect(mcpServer).to.be.an('object');
    });
  });
});

