# View Image MCP Server

Stdio-based Model Context Protocol (MCP) server that provides image viewing capabilities for AI agents. Accepts images via file path or base64 data URI and returns them in a standardized multipart format with metadata.

## Features

- **File Path Input**: Load images directly from the filesystem
- **Base64 Input**: Accept images as data URI with base64 encoding
- **Format Conversion**: Automatically converts JPEG, WebP, GIF to PNG
- **Metadata Extraction**: Returns image dimensions and original format
- **Multipart Output**: Returns structured content matching MCP multipart format

## Supported Formats

| Format | File Extension | MIME Type |
|--------|---------------|-----------|
| PNG | `.png` | `image/png` |
| JPEG | `.jpg`, `.jpeg` | `image/jpeg` |
| WebP | `.webp` | `image/webp` |
| GIF | `.gif` | `image/gif` |

## Running

From the repository root after `npm install`:

- **macOS/Linux**: `run.sh`
- **Windows**: `run.cmd`

Or use npm scripts from the repository root:

```bash
npm run build:view-image   # Build the package
npm run test:view-image    # Run tests
```

## Tool

### `view_image`

View and analyze an image from a file path or base64 data.

**Arguments:**
- `filePath` (optional): Absolute path to an image file on disk
- `base64Data` (optional): Base64-encoded image data URI (e.g., `data:image/png;base64,...`)

**Note:** Exactly one of `filePath` or `base64Data` must be provided.

**Example (file path):**
```json
{ "filePath": "/path/to/image.jpg" }
```

**Example (base64):**
```json
{ "base64Data": "data:image/png;base64,iVBORw0KGgo..." }
```

## Response Format

The tool returns multipart content with metadata and image data:

```json
{
  "content": [
    {
      "type": "text",
      "mimeType": "application/json",
      "text": "{\"width\":1920,\"height\":1080,\"originalFormat\":\"jpeg\",\"filePath\":\"/path/to/image.jpg\"}"
    },
    {
      "type": "image",
      "mimeType": "image/png",
      "data": "iVBORw0KGgo..."
    }
  ]
}
```

### Metadata Fields

| Field | Type | Description |
|-------|------|-------------|
| `width` | number | Image width in pixels |
| `height` | number | Image height in pixels |
| `originalFormat` | string | Original format before conversion (`png`, `jpeg`, `webp`, `gif`) |
| `filePath` | string (optional) | Original file path (only present when loaded from path) |

## Error Handling

Errors are returned in the standard MCP error format:

```json
{
  "isError": true,
  "content": [
    {
      "type": "text",
      "text": "Error: File not found: /path/to/missing.jpg"
    }
  ]
}
```

## VS Code (mcp.json) configuration

To run and test the MCP server from VS Code (using an MCP extension that reads `mcp.json`), add a workspace configuration file at `.vscode/mcp.json`. The file tells the extension how to start the server and exposes the `view_image` tool schema so editor tooling can validate requests.

Example `.vscode/mcp.json` (adapt paths/commands to your environment):

Windows (use the project `run.cmd`):

```json
{
  "servers": {
    "view-image": {
      "type": "stdio",
      "command": "C:\\FULL\\PATH\\TO\\REPO\\run.cmd"
    }
  }
}
```

macOS / Linux (use `run.sh`):

```json
{
  "servers": {
    "view-image": {
      "type": "stdio",
      "command": "/full/path/to/repo/run.sh"
    }
  }
}
```

## Build

```bash
npm install
npm run build
npm run start
```

## Testing

```bash
npm run test           # All tests
npm run test:unit      # Unit tests only
npm run test:integration  # Integration tests only
```
