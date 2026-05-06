(function () {
  const vscode = acquireVsCodeApi();

  const state = {
    viewport: "desktop",
    dataUrl: "",
    result: null
  };

  const elements = {
    dropzone: document.getElementById("dropzone"),
    fileInput: document.getElementById("fileInput"),
    browseButton: document.getElementById("browseButton"),
    settingsButton: document.getElementById("settingsButton"),
    status: document.getElementById("status"),
    analysisBadge: document.getElementById("analysisBadge"),
    analysisSummary: document.getElementById("analysisSummary"),
    componentList: document.getElementById("componentList"),
    previewMeta: document.getElementById("previewMeta"),
    previewCanvas: document.getElementById("previewCanvas"),
    codeOutput: document.getElementById("codeOutput"),
    copyButton: document.getElementById("copyButton"),
    saveButton: document.getElementById("saveButton"),
    viewportButtons: Array.from(document.querySelectorAll("[data-viewport]"))
  };

  initialize();

  function initialize() {
    elements.browseButton.addEventListener("click", () => elements.fileInput.click());
    elements.settingsButton.addEventListener("click", () => vscode.postMessage({ type: "openSettings" }));
    elements.fileInput.addEventListener("change", async (event) => {
      const file = event.target.files?.[0];
      if (file) {
        await handleFile(file);
      }
    });

    elements.dropzone.addEventListener("dragover", (event) => {
      event.preventDefault();
      elements.dropzone.classList.add("dragover");
    });

    elements.dropzone.addEventListener("dragleave", () => {
      elements.dropzone.classList.remove("dragover");
    });

    elements.dropzone.addEventListener("drop", async (event) => {
      event.preventDefault();
      elements.dropzone.classList.remove("dragover");
      const file = event.dataTransfer?.files?.[0];
      if (file) {
        await handleFile(file);
      }
    });

    document.addEventListener("paste", async (event) => {
      const items = Array.from(event.clipboardData?.items ?? []);
      const imageItem = items.find((item) => item.type.startsWith("image/"));
      const file = imageItem?.getAsFile();
      if (file) {
        await handleFile(file);
      }
    });

    elements.copyButton.addEventListener("click", () => {
      if (elements.codeOutput.value.trim()) {
        vscode.postMessage({ type: "copyCode", payload: elements.codeOutput.value });
      }
    });

    elements.saveButton.addEventListener("click", () => {
      if (elements.codeOutput.value.trim()) {
        vscode.postMessage({ type: "saveCode", payload: elements.codeOutput.value });
      }
    });

    elements.viewportButtons.forEach((button) => {
      button.addEventListener("click", () => {
        state.viewport = button.dataset.viewport || "desktop";
        syncViewportButtons();
        renderPreview();
      });
    });

    window.addEventListener("message", (event) => {
      const message = event.data;
      if (message.type === "analysisResult") {
        state.result = message.payload;
        elements.codeOutput.value = message.payload.jsx || "";
        updateStatus("Generation complete.", "ready");
        renderAnalysis();
        renderComponentList();
        renderPreview();
        return;
      }

      if (message.type === "analysisError") {
        state.result = null;
        elements.codeOutput.value = "";
        updateStatus(message.payload || "Generation failed.", "error");
        renderAnalysis();
        renderComponentList();
        renderPreview();
      }
    });
  }

  async function handleFile(file) {
    state.dataUrl = await fileToDataUrl(file);
    state.result = null;
    elements.codeOutput.value = "";
    updateStatus(`Sending ${file.name} to the model...`, "working");
    renderAnalysis();
    renderComponentList();
    renderPreview();
    vscode.postMessage({
      type: "analyzeScreenshot",
      payload: {
        dataUrl: state.dataUrl,
        fileName: file.name
      }
    });
  }

  function updateStatus(message, stateName) {
    elements.status.textContent = message;
    elements.analysisBadge.textContent =
      stateName === "working" ? "Processing" : stateName === "ready" ? "Ready" : stateName === "error" ? "Error" : "Idle";
  }

  function syncViewportButtons() {
    elements.viewportButtons.forEach((button) => {
      button.classList.toggle("active", button.dataset.viewport === state.viewport);
    });
  }

  function renderAnalysis() {
    if (!state.result) {
      elements.analysisSummary.innerHTML = state.dataUrl
        ? "Waiting for the model response."
        : "Upload a screenshot to get AI-generated component extraction, spacing notes, palette hints, and responsive layout guidance.";
      elements.previewMeta.textContent = "Preview updates after each AI analysis pass.";
      return;
    }

    const result = state.result;
    elements.analysisSummary.innerHTML = `
      <div class="metric-grid">
        <div class="metric">
          <span class="metric-label">Component</span>
          <div class="metric-value">${escapeHtml(result.componentName)}</div>
        </div>
        <div class="metric">
          <span class="metric-label">Detected Blocks</span>
          <div class="metric-value">${result.detectedComponents.length}</div>
        </div>
      </div>
      <p class="component-meta">${escapeHtml(result.summary)}</p>
      <div>
        <span class="metric-label">Palette</span>
        <div class="swatch-row">
          ${result.palette
            .map(
              (color) => `
                <div class="swatch">
                  <span class="swatch-dot" style="background:${color}"></span>
                  <span>${escapeHtml(color)}</span>
                </div>
              `
            )
            .join("")}
        </div>
      </div>
      <div>
        <span class="metric-label">Spacing</span>
        <div class="chip-row">
          ${result.spacing.scale.map((value) => `<span class="chip">${escapeHtml(value)}</span>`).join("")}
        </div>
        <p class="component-meta">${escapeHtml(result.spacing.notes)}</p>
      </div>
      <div>
        <span class="metric-label">Responsive</span>
        <div class="chip-row">
          ${result.responsive.breakpoints.map((value) => `<span class="chip">${escapeHtml(value)}</span>`).join("")}
        </div>
        <p class="component-meta">${escapeHtml(result.responsive.notes)}</p>
      </div>
    `;

    elements.previewMeta.textContent = result.summary;
  }

  function renderComponentList() {
    if (!state.result) {
      elements.componentList.innerHTML = state.dataUrl ? "Waiting for the model response." : "No components detected yet.";
      return;
    }

    elements.componentList.innerHTML = state.result.detectedComponents
      .map(
        (component) => `
          <div class="component-item">
            <div class="component-title">
              <strong>${escapeHtml(component.name)}</strong>
            </div>
            <div class="component-meta">${escapeHtml(component.role)}</div>
            <div class="chip-row">
              ${component.tailwindHints.map((hint) => `<span class="chip">${escapeHtml(hint)}</span>`).join("")}
            </div>
          </div>
        `
      )
      .join("");
  }

  function renderPreview() {
    if (!state.dataUrl && !state.result) {
      elements.previewCanvas.classList.add("empty-preview");
      elements.previewCanvas.innerHTML = "<p>Preview unavailable until an image is analyzed.</p>";
      return;
    }

    const previewWidth = state.viewport === "mobile" ? 390 : state.viewport === "tablet" ? 820 : 1280;
    const renderedMarkup = state.result
      ? buildPreviewDocument(state.result.previewHtml)
      : "<div style='display:grid;place-items:center;height:100%;color:#94a3b8'>Waiting for preview...</div>";

    elements.previewCanvas.classList.remove("empty-preview");
    elements.previewCanvas.innerHTML = `
      <div class="preview-split">
        <div class="preview-pane">
          <div class="preview-pane-title">Source Screenshot</div>
          <div class="source-frame">
            <img class="source-image" src="${state.dataUrl}" alt="Uploaded screenshot" />
          </div>
        </div>
        <div class="preview-pane">
          <div class="preview-pane-title">Rendered Output</div>
          <div class="iframe-frame" style="max-width:${previewWidth}px;">
            <iframe class="preview-iframe" sandbox="allow-scripts allow-same-origin" srcdoc="${escapeAttribute(renderedMarkup)}"></iframe>
          </div>
        </div>
      </div>
    `;
  }

  function buildPreviewDocument(previewHtml) {
    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
      html, body { margin: 0; min-height: 100%; background: #ffffff; }
      body { font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
    </style>
  </head>
  <body>
    ${previewHtml}
  </body>
</html>`;
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeAttribute(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
})();
