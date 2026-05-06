import * as vscode from "vscode";

export type GeneratedComponentPayload = {
  componentName: string;
  summary: string;
  detectedComponents: Array<{
    name: string;
    role: string;
    tailwindHints: string[];
  }>;
  palette: string[];
  spacing: {
    scale: string[];
    notes: string;
  };
  responsive: {
    breakpoints: string[];
    notes: string;
  };
  jsx: string;
  previewHtml: string;
};

type ResponsesApiSuccess = {
  output?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      text?: string;
    }>;
  }>;
  output_text?: string;
  error?: {
    message?: string;
  };
};

export async function generateFromScreenshot(dataUrl: string): Promise<GeneratedComponentPayload> {
  const configuration = vscode.workspace.getConfiguration("uiScreenshotReact.openai");
  const apiKey = String(configuration.get<string>("apiKey") || process.env.OPENAI_API_KEY || "").trim();
  const model = String(configuration.get<string>("model") || "gpt-4.1").trim();
  const baseUrl = String(configuration.get<string>("baseUrl") || "https://api.openai.com/v1/responses").trim();

  if (!apiKey) {
    throw new Error(
      "Missing OpenAI API key. Set uiScreenshotReact.openai.apiKey in VS Code settings or define OPENAI_API_KEY."
    );
  }

  const response = await fetch(baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text:
                "You convert a single UI screenshot into React + Tailwind code. Return structured JSON only. Reconstruct the layout faithfully. Preserve visible hierarchy, sections, cards, buttons, headings, spacing intent, color intent, and responsiveness. Do not describe the screenshot abstractly; produce implementation-ready output. If text is unreadable, use sensible placeholder copy that matches the visual role."
            }
          ]
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text:
                "Analyze this UI screenshot and return JSON with: componentName, summary, detectedComponents, palette, spacing, responsive, jsx, previewHtml. The jsx must be a complete default-export React component using Tailwind classes only. The previewHtml must be body-safe HTML markup that visually mirrors the same screen using Tailwind classes only, without script tags."
            },
            {
              type: "input_image",
              image_url: dataUrl
            }
          ]
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "ui_screenshot_to_react",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: [
              "componentName",
              "summary",
              "detectedComponents",
              "palette",
              "spacing",
              "responsive",
              "jsx",
              "previewHtml"
            ],
            properties: {
              componentName: { type: "string" },
              summary: { type: "string" },
              detectedComponents: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["name", "role", "tailwindHints"],
                  properties: {
                    name: { type: "string" },
                    role: { type: "string" },
                    tailwindHints: {
                      type: "array",
                      items: { type: "string" }
                    }
                  }
                }
              },
              palette: {
                type: "array",
                items: { type: "string" }
              },
              spacing: {
                type: "object",
                additionalProperties: false,
                required: ["scale", "notes"],
                properties: {
                  scale: {
                    type: "array",
                    items: { type: "string" }
                  },
                  notes: { type: "string" }
                }
              },
              responsive: {
                type: "object",
                additionalProperties: false,
                required: ["breakpoints", "notes"],
                properties: {
                  breakpoints: {
                    type: "array",
                    items: { type: "string" }
                  },
                  notes: { type: "string" }
                }
              },
              jsx: { type: "string" },
              previewHtml: { type: "string" }
            }
          }
        }
      }
    })
  });

  const json = (await response.json()) as ResponsesApiSuccess;

  if (!response.ok) {
    throw new Error(json.error?.message || `OpenAI request failed with status ${response.status}.`);
  }

  const outputText = extractOutputText(json);
  if (!outputText) {
    throw new Error("The model returned an empty response.");
  }

  return JSON.parse(outputText) as GeneratedComponentPayload;
}

function extractOutputText(response: ResponsesApiSuccess): string {
  if (typeof response.output_text === "string" && response.output_text.trim()) {
    return response.output_text;
  }

  const fragments: string[] = [];
  for (const item of response.output || []) {
    for (const content of item.content || []) {
      if (content.type === "output_text" && typeof content.text === "string") {
        fragments.push(content.text);
      }
    }
  }

  return fragments.join("").trim();
}
