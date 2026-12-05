import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Scanner } from "../../src/components/Tools.jsx";

const decodedText = "https://example.com/pasted-screenshot";
let host;
let root;

function pasteEvent(file, filesOnly = false) {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", {
    value: {
      items: filesOnly
        ? []
        : [{ kind: "file", type: file.type, getAsFile: () => file }],
      files: [file],
    },
  });
  return event;
}

function screenshot() {
  return new File([new Uint8Array([137, 80, 78, 71])], "screenshot.png", {
    type: "image/png",
  });
}

async function render(active = true) {
  await act(async () =>
    root.render(createElement(Scanner, { active, onUseText: vi.fn() })),
  );
}

beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);

  // Supply decoded pixels while exercising the actual jsQR decoder and file flow.
  const qr = window.QRCodeLib.create(decodedText, {
    errorCorrectionLevel: "M",
  });
  const size = (qr.modules.size + 8) * 4;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const row = Math.floor(y / 4) - 4;
      const col = Math.floor(x / 4) - 4;
      if (
        row >= 0 &&
        col >= 0 &&
        row < qr.modules.size &&
        col < qr.modules.size &&
        qr.modules.data[row * qr.modules.size + col]
      ) {
        const i = (y * size + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = 0;
      }
    }
  vi.stubGlobal(
    "Image",
    class {
      naturalWidth = size;
      naturalHeight = size;
      set src(value) {
        queueMicrotask(() => this.onload?.());
      }
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
    getImageData: () => ({ data, width: size, height: size }),
  });
  vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(
    function () {
      Object.defineProperty(this, "result", {
        value: "data:image/png;base64,c2NyZWVuc2hvdA==",
      });
      this.onload?.(new Event("load"));
    },
  );
  await import("jsqr");
  await render();
  vi.useFakeTimers();
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("scanner image input", () => {
  it.each(["paste-items", "paste-files", "drop"])(
    "decodes images supplied through %s",
    async (method) => {
      const file = screenshot();
      let event;
      let target = document.body;
      if (method === "drop") {
        event = new Event("drop", { bubbles: true, cancelable: true });
        Object.defineProperty(event, "dataTransfer", {
          value: { files: [file] },
        });
        target = host.querySelector('[role="group"]');
      } else {
        event = pasteEvent(file, method === "paste-files");
      }
      const reads = vi.spyOn(FileReader.prototype, "readAsDataURL");
      await act(async () => {
        target.dispatchEvent(event);
        await vi.runAllTimersAsync();
      });
      expect(event.defaultPrevented).toBe(true);
      expect(host.textContent).toContain(decodedText);
      expect(reads).toHaveBeenCalledTimes(1);
      expect(host.querySelector('[role="alert"]')).toBeNull();
      expect(
        host.querySelector('img[alt="待识别的二维码图片"]'),
      ).not.toBeNull();
    },
  );

  it("leaves normal paste, editable fields and inactive scanner pages alone", async () => {
    const reads = vi.spyOn(FileReader.prototype, "readAsDataURL");
    const plain = new Event("paste", { bubbles: true, cancelable: true });
    await act(async () => document.body.dispatchEvent(plain));
    expect(plain.defaultPrevented).toBe(false);

    const textarea = document.createElement("textarea");
    host.appendChild(textarea);
    const editablePaste = pasteEvent(screenshot());
    await act(async () => textarea.dispatchEvent(editablePaste));
    expect(editablePaste.defaultPrevented).toBe(false);
    textarea.remove();

    await render(false);
    const inactivePaste = pasteEvent(screenshot());
    await act(async () => document.body.dispatchEvent(inactivePaste));
    expect(inactivePaste.defaultPrevented).toBe(false);
    expect(reads).not.toHaveBeenCalled();
  });
});
