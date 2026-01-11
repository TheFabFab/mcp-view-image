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

```json
"view-image": {
			"command": "node",
			"args": [
				"-r",
				"ts-node/register",
				"tools/view-image/src/index.ts"
			],
			"env": {
				"TS_NODE_PROJECT": "tools/view-image/tsconfig.json"
			}
		}
```

Notes and tips:

- For development prefer `npm run dev` (runs `ts-node`), or use `npm run build` + `npm run start` for a production build.
- On Windows you can point `command` to `run.cmd` or use `npm` with the appropriate script.
- After saving `.vscode/mcp.json`, start the configured server from the MCP extension or the terminal; the extension should detect the `view_image` tool and use the provided schema for validation and IntelliSense.
- You can also add tasks or launch configurations in `.vscode/tasks.json` / `.vscode/launch.json` to build, run tests, or attach a debugger while the MCP server runs.

## Build

```bash
npm --prefix tools/view-image install
npm --prefix tools/view-image run build
npm --prefix tools/view-image run start
```

## Testing

```bash
npm --prefix tools/view-image run test           # All tests
npm --prefix tools/view-image run test:unit      # Unit tests only
npm --prefix tools/view-image run test:integration  # Integration tests only
```
