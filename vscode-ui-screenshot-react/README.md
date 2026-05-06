# UI Screenshot to React + Tailwind

VS Code extension for turning pasted UI screenshots into React + Tailwind output using a vision-capable model.

## Included capabilities

- Screenshot paste, drop, and file upload inside a VS Code webview
- Vision-based screenshot analysis through the OpenAI Responses API
- Generated React + Tailwind component output
- Source screenshot and rendered preview side by side inside VS Code
- Palette, spacing, responsive notes, and detected component summaries
- Copy and save actions for the generated component

## Configuration

Set one of these before using the extension:

- `uiScreenshotReact.openai.apiKey` in VS Code settings
- `OPENAI_API_KEY` in your environment

Optional settings:

- `uiScreenshotReact.openai.model` default: `gpt-4.1`
- `uiScreenshotReact.openai.baseUrl` default: `https://api.openai.com/v1/responses`

## Run locally

```bash
npm install
npm run compile
```

Then open this folder in VS Code and press `F5` to launch the extension host. Run the command:

```text
UI Screenshot: Open Generator
```

## Notes

- Generated code quality depends on the screenshot quality and the configured model.
- The extension sends the uploaded screenshot to the configured API endpoint for analysis.
