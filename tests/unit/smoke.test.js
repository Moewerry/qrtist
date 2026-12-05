import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import App from "../../src/App.jsx";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
let root;
let host;

function byText(selector, text, scope = document) {
  const element = [...scope.querySelectorAll(selector)].find(
    (node) => node.textContent.trim() === text,
  );
  if (!element) throw new Error(`Missing ${selector}: ${text}`);
  return element;
}

async function click(element) {
  await act(async () => {
    element.click();
    await settle();
  });
}

async function press(element, key) {
  await act(async () => {
    element.focus();
    element.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
    await settle();
  });
}

async function enterValue(element, value) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
  });
}

async function remountMobile() {
  await act(async () => {
    root.unmount();
    await settle();
  });
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query) => ({
      matches: query === "(max-width: 767px)",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  root = createRoot(host);
  await act(async () => {
    root.render(createElement(App));
    await settle();
  });
}

describe("test harness", () => {
  it("exposes the bundled QR encoder without a network request", () => {
    const qr = window.QRCodeLib.create("https://example.com", {
      errorCorrectionLevel: "M",
    });
    expect(qr.modules.size).toBeGreaterThanOrEqual(21);
  });
});

describe("React workspace interactions", () => {
  beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    HTMLElement.prototype.scrollIntoView = vi.fn();
    HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
    HTMLElement.prototype.setPointerCapture = vi.fn();
    HTMLElement.prototype.releasePointerCapture = vi.fn();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    localStorage.clear();
    window.history.replaceState(null, "", "/");
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root.render(createElement(App));
      await settle();
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
      await settle();
    });
    host.remove();
    document.documentElement.classList.remove("dark");
    document.documentElement.removeAttribute("data-theme");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("opens a modal, closes with Escape and returns keyboard focus to its opener", async () => {
    const opener = host.querySelector('button[aria-label="批量制作"]');
    opener.focus();
    await click(opener);
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain("批量制作二维码");
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(
      host
        .querySelector('[aria-label="二维码内容"]')
        .closest('[aria-hidden="true"]'),
    ).not.toBeNull();
    expect(document.body.style.pointerEvents).toBe("none");

    await press(document.activeElement, "Escape");
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(
      host
        .querySelector('[aria-label="二维码内容"]')
        .closest('[aria-hidden="true"]'),
    ).toBeNull();
    // Radix restores focus in a deferred unmount callback, after React's
    // close render. Wait for that contract rather than one timer tick.
    await act(async () => {
      await vi.waitFor(
        () => expect(document.activeElement === opener).toBe(true),
        { timeout: 500, interval: 10 },
      );
    });
  });

  it("retains entered content and its preview across scanner mode switches", async () => {
    await enterValue(
      host.querySelector("#urlInput"),
      "https://example.com/kept",
    );
    const preview = host.querySelector('img[alt="当前二维码预览"]').src;
    await press(byText('[role="tab"]', "识别二维码", host), "Enter");
    expect(host.querySelector("#urlInput")).toBeNull();
    expect(host.querySelector('[aria-label="上传二维码图片"]')).not.toBeNull();
    await press(byText('[role="tab"]', "制作二维码", host), "Enter");
    expect(host.querySelector("#urlInput").value).toBe(
      "https://example.com/kept",
    );
    expect(host.querySelector('img[alt="当前二维码预览"]').src).toBe(preview);
  });

  it("keeps mobile bottom navigation and scanner state when visiting preview", async () => {
    await remountMobile();
    await enterValue(
      host.querySelector("#urlInput"),
      "https://example.com/scan-navigation",
    );
    const before = host.querySelector('img[alt="当前二维码预览"]').src;
    const navigation = host.querySelector('nav[aria-label="页面导航"]');
    await press(byText('[role="tab"]', "识别二维码", host), "Enter");
    const scannerInput = host.querySelector('[aria-label="上传二维码图片"]');
    expect(scannerInput).not.toBeNull();
    expect(host.querySelector('nav[aria-label="页面导航"]')).toBe(navigation);
    expect(navigation.querySelectorAll('[role="tab"]')).toHaveLength(2);

    await press(byText('[role="tab"]', "预览", navigation), "Enter");
    expect(host.querySelector(".app-frame").dataset.view).toBe("preview");
    expect(navigation.dataset.active).toBe("preview");
    expect(host.querySelector('img[alt="当前二维码预览"]').src).toBe(before);
    await press(byText('[role="tab"]', "内容", navigation), "Enter");
    expect(host.querySelector(".workspace").dataset.mode).toBe("scan");
    expect(host.querySelector('[aria-label="上传二维码图片"]')).toBe(
      scannerInput,
    );
    expect(
      byText('[role="tab"]', "识别二维码", host).getAttribute("aria-selected"),
    ).toBe("true");
    await press(byText('[role="tab"]', "制作二维码", host), "Enter");
    expect(host.querySelector("#urlInput").value).toBe(
      "https://example.com/scan-navigation",
    );
  });

  it("keeps edited content when the already active quick type is clicked", async () => {
    await enterValue(
      host.querySelector("#urlInput"),
      "https://example.com/my-edited-link",
    );
    const preview = host.querySelector('img[alt="当前二维码预览"]').src;
    const activeType = byText('button[aria-pressed="true"]', "网址链接", host);
    await click(activeType);
    expect(host.querySelector("#urlInput").value).toBe(
      "https://example.com/my-edited-link",
    );
    expect(host.querySelector('img[alt="当前二维码预览"]').src).toBe(preview);
  });

  it("undoes a continuous typing session in one toolbar action and can redo it", async () => {
    const input = host.querySelector("#urlInput");
    const original = input.value;
    const clock = vi.spyOn(Date, "now");
    for (const [index, suffix] of ["a", "ab", "abc"].entries()) {
      clock.mockReturnValue(1000 + index * 100);
      await enterValue(input, `${original}/${suffix}`);
    }
    const undo = host.querySelector('button[aria-label="撤销"]');
    expect(undo.disabled).toBe(false);
    await click(undo);
    expect(input.value).toBe(original);
    expect(undo.disabled).toBe(true);
    const redo = host.querySelector('button[aria-label="重做"]');
    expect(redo.disabled).toBe(false);
    await click(redo);
    expect(input.value).toBe(`${original}/abc`);
  });

  it("exposes desktop tools as icon buttons and persists the theme", async () => {
    const toolbar = host.querySelector('[aria-label="快捷工具"]');
    expect(toolbar.querySelector('button[aria-label="更多工具"]')).toBeNull();
    for (const label of ["重置", "深色模式", "关于本站"]) {
      const button = toolbar.querySelector(`button[aria-label="${label}"]`);
      expect(button).not.toBeNull();
      expect(button.textContent.trim()).toBe("");
    }
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    await click(toolbar.querySelector('button[aria-label="深色模式"]'));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem("qrtist_theme")).toBe("dark");
    await click(toolbar.querySelector('button[aria-label="浅色模式"]'));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("qrtist_theme")).toBe("light");
    expect(document.querySelector('[role="menu"]')).toBeNull();

    const about = toolbar.querySelector('button[aria-label="关于本站"]');
    await act(async () => about.focus());
    await click(about);
    expect(document.querySelector('[role="dialog"] h2').textContent).toBe(
      "关于本站",
    );
    await press(document.activeElement, "Escape");
    await act(async () => {
      await vi.waitFor(() => expect(document.activeElement).toBe(about));
    });
  });

  it.each([false, true])(
    "restores default content and size from the toolbar reset (mobile: %s)",
    async (mobile) => {
      if (mobile) await remountMobile();
      const original = host.querySelector('img[alt="当前二维码预览"]').src;
      await enterValue(
        host.querySelector("#urlInput"),
        "https://example.com/edited",
      );
      await click(byText("button", "高清 600", host));
      const opener = host.querySelector('.toolbar button[aria-label="重置"]');
      expect(opener.textContent.trim()).toBe("");
      await act(async () => opener.focus());
      await click(opener);
      const dialog = document.querySelector('[role="dialog"]');
      await click(byText("button", "重置", dialog));
      expect(host.querySelector("#urlInput").value).toBe("https://example.com");
      expect(host.querySelector('img[alt="当前二维码预览"]').src).toBe(
        original,
      );
      expect(document.querySelector('[role="dialog"]')).toBeNull();
      await act(async () => {
        await vi.waitFor(() => expect(document.activeElement).toBe(opener));
      });
    },
  );

  it("keeps desktop content and the live preview while switching between content and style editing", async () => {
    const tabs = host.querySelector('[role="tablist"][aria-label="编辑面板"]');
    const workspace = host.querySelector(".workspace");
    const preview = host.querySelector('[aria-label="实时预览"]');
    const image = preview.querySelector('img[alt="当前二维码预览"]');
    await enterValue(
      host.querySelector("#urlInput"),
      "https://example.com/desktop-editor",
    );
    const before = image.src;
    const displayedSize = () =>
      preview.querySelector(".preview-size").textContent.replace(/\s/g, "");
    expect(displayedSize()).toBe("300×300px");

    await press(byText('[role="tab"]', "识别二维码", host), "Enter");
    expect(workspace.dataset.mode).toBe("scan");
    const scannerInput = host.querySelector('[aria-label="上传二维码图片"]');
    expect(byText('[role="tab"]', "样式", tabs).disabled).toBe(false);
    await press(byText('[role="tab"]', "样式", tabs), "Enter");
    expect(workspace.dataset.editorView).toBe("design");
    expect(workspace.dataset.mode).toBe("scan");
    expect(host.querySelector("#editor-content-panel").hidden).toBe(true);
    expect(host.querySelector("#editor-style-panel").hidden).toBe(false);
    expect(host.querySelector(".app-frame").dataset.view).toBe("content");
    expect(preview.isConnected).toBe(true);
    expect(host.querySelector('[aria-label="实时预览"]')).toBe(preview);
    await click(byText("button", "精选模板", host.querySelector(".editor-panel")));
    await click(
      byText("button", "极光靛蓝", host.querySelector(".editor-panel")),
    );
    expect(image.src).not.toBe(before);
    expect(displayedSize()).toBe("340×340px");
    await click(byText("button", "高清 600", preview));
    expect(displayedSize()).toBe("640×640px");
    await click(
      byText("button", "外框与底部标语", host.querySelector(".editor-panel")),
    );
    await enterValue(host.querySelector("#frameText"), "扫一扫");
    expect(displayedSize()).toBe("640×684px");

    await press(byText('[role="tab"]', "内容", tabs), "Enter");
    expect(workspace.dataset.editorView).toBe("content");
    expect(
      byText('[role="tab"]', "识别二维码", host).getAttribute("aria-selected"),
    ).toBe("true");
    expect(host.querySelector('[aria-label="上传二维码图片"]')).toBe(scannerInput);
    await press(byText('[role="tab"]', "制作二维码", host), "Enter");
    expect(host.querySelector("#urlInput").value).toBe(
      "https://example.com/desktop-editor",
    );
    expect(preview.isConnected).toBe(true);
    expect(host.querySelector('[aria-label="实时预览"]')).toBe(preview);
  });

  it("shows scalable gallery artwork including the preset background, frame and logo", async () => {
    await click(byText("button", "精选模板", host.querySelector(".editor-panel")));
    const card = byText(
      "button",
      "微信清绿",
      host.querySelector(".editor-panel"),
    );
    const gallery = new DOMParser().parseFromString(
      decodeURIComponent(
        card.querySelector("img").src.split(",").slice(1).join(","),
      ),
      "image/svg+xml",
    );
    expect(gallery.querySelector("parsererror")).toBeNull();
    expect(
      Number(gallery.documentElement.getAttribute("width")),
    ).toBeGreaterThanOrEqual(600);
    expect(gallery.documentElement.getAttribute("viewBox")).toBeTruthy();
    expect(gallery.querySelector('rect[fill="#f0fdf4"]')).not.toBeNull();
    expect(gallery.querySelector('[stroke="#15803d"]')).not.toBeNull();
    expect(gallery.querySelector("image").getAttribute("href")).toMatch(
      /^data:image\/svg\+xml/,
    );
    expect(gallery.documentElement.getAttribute("shape-rendering")).toBe(
      "geometricPrecision",
    );
    await click(card);
    const applied = new DOMParser().parseFromString(
      decodeURIComponent(
        host
          .querySelector('img[alt="当前二维码预览"]')
          .src.split(",")
          .slice(1)
          .join(","),
      ),
      "image/svg+xml",
    );
    expect(applied.querySelector("image").getAttribute("href")).toBe(
      gallery.querySelector("image").getAttribute("href"),
    );
    expect(applied.querySelector('[stroke="#15803d"]')).not.toBeNull();
  });

  it.each([false, true])(
    "randomizes styles directly in preview without losing content or size (mobile: %s)",
    async (mobile) => {
      if (mobile) await remountMobile();
      await enterValue(
        host.querySelector("#urlInput"),
        "https://example.com/random-preview",
      );
      await click(byText("button", "高清 600", host));
      if (mobile) await click(byText("button", "开始预览", host));
      const preview = host.querySelector(".preview-panel");
      const random = byText("button", "随机样式", preview);
      const image = preview.querySelector('img[alt="当前二维码预览"]');
      const initial = image.src;
      vi.spyOn(Math, "random").mockReturnValue(0);
      await click(random);
      const first = image.src;
      expect(first).not.toBe(initial);
      await click(random);
      expect(image.src).not.toBe(first);
      expect(host.querySelector("#urlInput").value).toBe(
        "https://example.com/random-preview",
      );
      expect(
        byText("button", "高清 600", host).getAttribute("aria-pressed"),
      ).toBe("true");
      if (mobile) {
        await click(byText("button", "调整样式", preview));
        const dialog = document.querySelector('[role="dialog"]');
        expect(dialog.querySelector('img[alt="样式实时预览"]').src).toBe(
          image.src,
        );
        await click(dialog.querySelector('button[aria-label="撤销"]'));
        expect(image.src).toBe(first);
      } else {
        await click(preview.querySelector('button[aria-label="撤销"]'));
        expect(image.src).toBe(first);
      }
    },
  );

  it("switches mobile navigation with arrow keys while retaining content and moving focus", async () => {
    await remountMobile();
    await enterValue(
      host.querySelector("#urlInput"),
      "https://example.com/mobile-navigation",
    );
    const navigation = host.querySelector('nav[aria-label="页面导航"]');
    const content = byText('[role="tab"]', "内容", navigation);
    const preview = byText('[role="tab"]', "预览", navigation);
    const image = host.querySelector('img[alt="当前二维码预览"]').src;

    await press(content, "ArrowRight");
    await act(async () => {
      await vi.waitFor(
        () => {
          expect(document.activeElement).toBe(preview);
          expect(preview.getAttribute("aria-selected")).toBe("true");
          expect(navigation.dataset.active).toBe("preview");
        },
        { timeout: 500, interval: 10 },
      );
    });
    expect(host.querySelector(".app-frame").dataset.view).toBe("preview");
    expect(host.querySelector('img[alt="当前二维码预览"]').src).toBe(image);

    await press(preview, "ArrowLeft");
    await act(async () => {
      await vi.waitFor(
        () => {
          expect(document.activeElement).toBe(content);
          expect(content.getAttribute("aria-selected")).toBe("true");
          expect(navigation.dataset.active).toBe("content");
        },
        { timeout: 500, interval: 10 },
      );
    });
    expect(host.querySelector(".app-frame").dataset.view).toBe("content");
    expect(host.querySelector("#urlInput").value).toBe(
      "https://example.com/mobile-navigation",
    );
  });

  it("edits mobile styles inside preview and keeps the small and full QR previews in sync", async () => {
    await remountMobile();
    const toolbar = host.querySelector('[aria-label="快捷工具"]');
    const toolbarUndo = toolbar.querySelector('button[aria-label="撤销"]');
    const toolbarRedo = toolbar.querySelector('button[aria-label="重做"]');
    expect(toolbarUndo.disabled).toBe(true);
    expect(toolbarRedo.disabled).toBe(true);
    expect(
      host.querySelectorAll('nav[aria-label="页面导航"] [role="tab"]'),
    ).toHaveLength(2);
    const before = host.querySelector('img[alt="当前二维码预览"]').src;
    await click(byText("button", "开始预览", host));
    expect(host.querySelector('[data-view="preview"]')).not.toBeNull();
    const opener = byText("button", "调整样式", host);
    opener.focus();
    await click(opener);
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog.querySelector("h2").textContent).toBe("样式设计");
    expect(host.querySelector('[data-view="preview"]')).not.toBeNull();
    expect(byText("button", "精选模板", dialog).getAttribute("aria-expanded")).toBe("false");
    expect(byText("button", "中心 Logo", dialog).getAttribute("aria-expanded")).toBe("true");
    await click(byText("button", "精选模板", dialog));
    await click(byText("button", "极光靛蓝", dialog));
    const full = host.querySelector('img[alt="当前二维码预览"]').src;
    const live = dialog.querySelector('img[alt="样式实时预览"]').src;
    expect(full).not.toBe(before);
    expect(live).toBe(full);
    const undo = dialog.querySelector('button[aria-label="撤销"]');
    const redo = dialog.querySelector('button[aria-label="重做"]');
    expect(undo.disabled).toBe(false);
    expect(toolbarUndo.disabled).toBe(false);
    await click(undo);
    expect(dialog.querySelector('img[alt="样式实时预览"]').src).toBe(before);
    expect(redo.disabled).toBe(false);
    expect(toolbarRedo.disabled).toBe(false);
    await click(redo);
    expect(toolbarRedo.disabled).toBe(true);
    expect(dialog.querySelector('img[alt="样式实时预览"]').src).toBe(full);
    await click(byText("button", "完成", dialog));
    await act(async () => {
      await vi.waitFor(
        () => expect(document.querySelector('[role="dialog"]')).toBeNull(),
        { timeout: 750, interval: 10 },
      );
    });
    expect(host.querySelector('[data-view="preview"]')).not.toBeNull();
    await act(async () => {
      await vi.waitFor(
        () => expect(document.activeElement === opener).toBe(true),
        { timeout: 500, interval: 10 },
      );
    });
    await click(toolbarUndo);
    expect(host.querySelector('img[alt="当前二维码预览"]').src).toBe(before);
    await click(toolbarRedo);
    expect(host.querySelector('img[alt="当前二维码预览"]').src).toBe(full);
  });

  it("expands and shrinks the mobile style panel within its two heights and resets on reopen", async () => {
    await remountMobile();
    await click(byText("button", "开始预览", host));
    const opener = byText("button", "调整样式", host);
    await click(opener);
    const panel = document.querySelector('.design-sheet[role="dialog"]');
    const handle = panel.querySelector('button[aria-label="展开样式面板"]');
    expect(panel.dataset.expanded).toBe("false");
    expect(handle.getAttribute("aria-expanded")).toBe("false");

    await press(handle, "ArrowUp");
    expect(panel.dataset.expanded).toBe("true");
    expect(handle.getAttribute("aria-expanded")).toBe("true");
    expect(handle.getAttribute("aria-label")).toBe("收起样式面板");
    await press(handle, "ArrowUp");
    expect(panel.dataset.expanded).toBe("true");

    await press(handle, "ArrowDown");
    expect(panel.dataset.expanded).toBe("false");
    expect(handle.getAttribute("aria-expanded")).toBe("false");
    await press(handle, "ArrowDown");
    expect(panel.dataset.expanded).toBe("false");
    expect(panel.getAttribute("data-state")).toBe("open");

    await click(handle);
    expect(panel.dataset.expanded).toBe("true");
    await click(byText("button", "完成", panel));
    await act(async () => {
      await vi.waitFor(
        () => expect(document.querySelector('[role="dialog"]')).toBeNull(),
        { timeout: 750, interval: 10 },
      );
    });
    await click(opener);
    const reopened = document.querySelector('.design-sheet[role="dialog"]');
    expect(reopened.dataset.expanded).toBe("false");
    expect(
      reopened
        .querySelector('button[aria-label="展开样式面板"]')
        .getAttribute("aria-expanded"),
    ).toBe("false");
  });

  it("ignores the click following an upward handle drag while keeping keyboard activation available", async () => {
    await remountMobile();
    await click(byText("button", "开始预览", host));
    await click(byText("button", "调整样式", host));
    const panel = document.querySelector('.design-sheet[role="dialog"]');
    const handle = panel.querySelector('button[aria-label="展开样式面板"]');
    await press(handle, "ArrowUp");
    expect(panel.dataset.expanded).toBe("true");

    // Exercise our capture handlers without asking jsdom to calculate Vaul's
    // drag transforms; this regression checks the subsequent click handling.
    for (const type of ["pointerdown", "pointermove", "pointerup"])
      handle.addEventListener(type, (event) => event.stopPropagation());
    await act(async () => {
      for (const [type, clientY] of [
        ["pointerdown", 300],
        ["pointermove", 200],
        ["pointerup", 200],
      ]) {
        const event = new MouseEvent(type, {
          bubbles: true,
          cancelable: true,
          button: 0,
          clientX: 150,
          clientY,
        });
        Object.defineProperties(event, {
          pointerId: { value: 1 },
          pointerType: { value: "touch" },
          isPrimary: { value: true },
        });
        handle.dispatchEvent(event);
      }
      handle.dispatchEvent(
        new MouseEvent("click", { bubbles: true, detail: 1 }),
      );
      await settle();
    });
    expect(panel.dataset.expanded).toBe("true");
    expect(handle.getAttribute("aria-expanded")).toBe("true");

    await click(handle);
    expect(panel.dataset.expanded).toBe("false");
    expect(handle.getAttribute("aria-expanded")).toBe("false");
  });

  it("uses the mobile tools menu for theme and restores focus after the About dialog", async () => {
    await remountMobile();
    const more = host.querySelector('button[aria-label="更多工具"]');
    expect(more).not.toBeNull();
    expect(host.querySelector('button[aria-label="撤销"]').disabled).toBe(true);
    expect(host.querySelector('button[aria-label="关于本站"]')).toBeNull();
    await press(more, "Enter");
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
    expect(
      [...document.querySelectorAll('[role="menuitem"]')].map((item) =>
        item.textContent.trim(),
      ),
    ).toEqual(["深色模式", "关于本站"]);
    await press(byText('[role="menuitem"]', "深色模式"), "Enter");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem("qrtist_theme")).toBe("dark");
    expect(document.querySelector('[role="menu"]')).toBeNull();

    await press(more, "Enter");
    await press(byText('[role="menuitem"]', "关于本站"), "Enter");
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog.querySelector("h2").textContent).toBe("关于本站");
    expect(dialog.contains(document.activeElement)).toBe(true);
    await press(document.activeElement, "Escape");
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await act(async () => {
      await vi.waitFor(
        () => expect(document.activeElement === more).toBe(true),
        { timeout: 500, interval: 10 },
      );
    });
  });

  it("uses a keyboard accessible Select and renders the selected type fields", async () => {
    const trigger = host.querySelector(
      '[role="combobox"][aria-label="选择二维码内容类型"]',
    );
    expect(trigger.tagName).toBe("BUTTON");
    await press(trigger, "Enter");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const options = [...document.querySelectorAll('[role="option"]')];
    expect(options).toHaveLength(11);
    const wifi = options.find(
      (option) => option.textContent.trim() === "Wi-Fi 网络",
    );
    expect(wifi).toBeDefined();
    await press(wifi, "Enter");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(host.querySelector("#wifiSsid")).not.toBeNull();
    const security = host.querySelector(
      '[role="combobox"][aria-label="加密方式"]',
    );
    expect(security).not.toBeNull();
    expect(security.textContent).toContain("WPA / WPA2");
    expect(document.activeElement).toBe(trigger);
  });
});
