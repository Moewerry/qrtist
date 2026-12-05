import * as qrLibrary from "../../qr-bundle.js";
import { generateStyledSVG } from "../../js/design/render-svg.js";
import { qrTypeConfig } from "../../js/input/types.js";
import { getLogoPresetDataUrl } from "../../js/design/logo.js";

// The legacy UMD file sets a browser global when served directly, but bundlers
// wrap it as CommonJS. Support both forms without evaluating source strings.
const bundledLibrary = qrLibrary.default ?? qrLibrary;
if (
  typeof window !== "undefined" &&
  !window.QRCodeLib &&
  typeof bundledLibrary.create === "function"
) {
  window.QRCodeLib = bundledLibrary;
}

export { qrTypeConfig };
export { TEMPLATES } from "../../js/design/templates.js";

const PATTERNS = [
  "square",
  "dots",
  "rounded",
  "extra-rounded",
  "classy",
  "classy-rounded",
  "classy-dots",
];
const OUTER_CORNERS = [
  "square",
  "rounded",
  "circle",
  "diamond",
  "octagon",
  "squircle",
];
const INNER_CORNERS = ["square", "dot", "rounded", "star", "diamond", "cross"];
const FRAMES = [
  "none",
  "simple",
  "rounded-rect",
  "thick-border",
  "double",
  "text-only",
];
const LOGOS = [
  "none",
  "globe",
  "scan-brackets",
  "scan-text",
  "chat-bubble",
  "wifi-icon",
  "heart",
  "gift",
  "map-pin",
  "sparkles-icon",
  "facebook",
  "instagram",
  "x-twitter",
  "youtube",
  "whatsapp",
  "linkedin",
  "tiktok",
  "spotify",
  "discord",
];
const MAX_LOGO_LENGTH = 8 * 1024 * 1024;

export const DEFAULT_CONFIG = Object.freeze({
  type: "url",
  values: Object.freeze({ urlInput: "https://example.com" }),
  fg: "#000000",
  bg: "#ffffff",
  pattern: "square",
  outerCorner: "square",
  innerCorner: "square",
  useGradient: false,
  gradientColor2: "#3b82f6",
  size: 300,
  logoSize: 20,
  logoMargin: 10,
  logoPreset: "none",
  logoColor: "#000000",
  logoDataUrl: null,
  frame: "none",
  frameColor: "#000000",
  frameText: "",
});

function integer(value, fallback, min, max) {
  if (value === "" || value == null) return fallback;
  const number = Number(value);
  return Number.isFinite(number)
    ? Math.min(max, Math.max(min, Math.round(number)))
    : fallback;
}

function color(value, fallback) {
  if (typeof value !== "string") return fallback;
  const hex = value.trim();
  if (/^#[\da-f]{6}$/i.test(hex)) return hex.toLowerCase();
  if (/^#[\da-f]{3}$/i.test(hex))
    return (
      "#" +
      [...hex.slice(1)]
        .map((char) => char + char)
        .join("")
        .toLowerCase()
    );
  return fallback;
}

function option(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

// Imported configurations may contain logos, but never fetch a remote URL or
// permit active SVG content. Raster uploads remain ordinary image data URLs.
function safeLogo(value) {
  if (typeof value !== "string" || value.length > MAX_LOGO_LENGTH) return null;
  if (
    /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[a-z\d+/=\s]+$/i.test(
      value,
    )
  )
    return value;
  const svg = value.match(
    /^data:image\/svg\+xml(?:;charset=utf-8)?(;base64)?,(.*)$/is,
  );
  if (!svg) return null;
  try {
    const content = svg[1] ? atob(svg[2]) : decodeURIComponent(svg[2]);
    if (!/<svg(?:\s|>)/i.test(content)) return null;
    if (
      /<(?:script|foreignObject|iframe|object|embed|style|image|use)\b/i.test(
        content,
      )
    )
      return null;
    if (
      /\bon[a-z]+\s*=|(?:href|src)\s*=|url\s*\(|<!ENTITY|<!DOCTYPE/i.test(
        content,
      )
    )
      return null;
    return value;
  } catch {
    return null;
  }
}

/** Keep the original JSON/share-link schema, constraining imported values. */
export function normalizeConfig(input) {
  const source =
    input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const type = Object.hasOwn(qrTypeConfig, source.type)
    ? source.type
    : DEFAULT_CONFIG.type;
  const sourceValues =
    source.values &&
    typeof source.values === "object" &&
    !Array.isArray(source.values)
      ? source.values
      : {};
  const values = {};
  for (const field of qrTypeConfig[type].fields) {
    const incoming = sourceValues[field.id];
    const value =
      typeof incoming === "string" || typeof incoming === "number"
        ? String(incoming).slice(0, 5000)
        : (field.value ?? "");
    values[field.id] = field.options
      ? option(
          value,
          field.options.map((item) => item.value),
          field.value ?? field.options[0].value,
        )
      : value;
  }
  const logoDataUrl = safeLogo(source.logoDataUrl ?? source.logo);
  let logoPreset = source.logoPreset;
  if (logoPreset === "custom") logoPreset = logoDataUrl ? "custom" : "none";
  else if (!LOGOS.includes(logoPreset))
    logoPreset = logoDataUrl ? "custom" : "none";
  return {
    type,
    values,
    fg: color(source.fg, DEFAULT_CONFIG.fg),
    bg: color(source.bg, DEFAULT_CONFIG.bg),
    pattern: option(source.pattern, PATTERNS, DEFAULT_CONFIG.pattern),
    outerCorner: option(
      source.outerCorner,
      OUTER_CORNERS,
      DEFAULT_CONFIG.outerCorner,
    ),
    innerCorner: option(
      source.innerCorner,
      INNER_CORNERS,
      DEFAULT_CONFIG.innerCorner,
    ),
    useGradient: source.useGradient === true,
    gradientColor2: color(source.gradientColor2, DEFAULT_CONFIG.gradientColor2),
    size: integer(source.size, DEFAULT_CONFIG.size, 200, 1000),
    logoSize: integer(source.logoSize, DEFAULT_CONFIG.logoSize, 10, 30),
    logoMargin: integer(source.logoMargin, DEFAULT_CONFIG.logoMargin, 0, 50),
    logoPreset,
    logoColor: color(source.logoColor, DEFAULT_CONFIG.logoColor),
    logoDataUrl,
    frame: option(source.frame, FRAMES, DEFAULT_CONFIG.frame),
    frameColor: color(source.frameColor, DEFAULT_CONFIG.frameColor),
    frameText:
      typeof source.frameText === "string" ? source.frameText.slice(0, 30) : "",
  };
}

export function encodeData(config) {
  const normalized = normalizeConfig(config);
  return qrTypeConfig[normalized.type].encode(normalized.values);
}

/** One SVG source drives full preview, mobile preview and both export types. */
export function renderSVG(config, dataOverride) {
  const cfg = normalizeConfig(config);
  const data =
    dataOverride == null
      ? qrTypeConfig[cfg.type].encode(cfg.values)
      : String(dataOverride);
  if (!data.trim()) throw new Error("请先填写二维码内容。");
  if (new TextEncoder().encode(data).length > 2953)
    throw new Error("内容过长，请缩短后再生成二维码。");
  const logo =
    cfg.logoPreset === "custom"
      ? cfg.logoDataUrl
      : getLogoPresetDataUrl(cfg.logoPreset, cfg.logoColor);
  const svg = generateStyledSVG(data, {
    width: cfg.size,
    dotsOptions: {
      color: cfg.fg,
      type: cfg.pattern,
      ...(cfg.useGradient ? { gradient: cfg.gradientColor2 } : {}),
    },
    backgroundOptions: { color: cfg.bg },
    cornersSquareOptions: { type: cfg.outerCorner },
    cornersDotOptions: { type: cfg.innerCorner },
    errorCorrectionLevel: logo ? "H" : "M",
    frameStyle: cfg.frame,
    frameColor: cfg.frameColor,
    frameText: cfg.frameText.trim(),
    logoDataUrl: logo,
    logoSize: cfg.logoSize,
    logoMargin: cfg.logoMargin,
    logoColor: cfg.logoPreset === "custom" ? cfg.logoColor : null,
  });
  if (!svg) throw new Error("无法生成二维码，请检查内容长度或调整设置。");
  return svg;
}

// Give image decoders enough intrinsic resolution for large, high-DPI previews.
// The vector viewBox and the actual PNG/SVG export dimensions stay unchanged.
export function qrPreviewSource(svg) {
  const preview = svg.replace(
    /(<svg\b[^>]*\bwidth=")(\d+)("\s+height=")(\d+)(")/,
    (match, before, width, between, height, after) => {
      const scale = Math.max(1, 1600 / Math.max(Number(width), Number(height)));
      return `${before}${Math.round(Number(width) * scale)}${between}${Math.round(Number(height) * scale)}${after}`;
    },
  );
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(preview)}`;
}

export async function svgToPngBlob(svg) {
  const url = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const image = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("图片渲染失败，请尝试下载 SVG。"));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    const context = canvas.getContext("2d");
    if (!context || !canvas.width || !canvas.height)
      throw new Error("当前浏览器无法创建图片。");
    context.drawImage(image, 0, 0);
    return await new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("PNG 导出失败。"))),
        "image/png",
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Safari needs the object URL to remain valid until download has started.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function filename(extension = "png") {
  return `qrtist-${new Date().toISOString().slice(0, 10)}.${extension === "svg" ? "svg" : "png"}`;
}

export async function exportQR(config, extension = "png", dataOverride) {
  const svg = renderSVG(config, dataOverride);
  const ext = extension === "svg" ? "svg" : "png";
  const blob =
    ext === "svg"
      ? new Blob([svg], { type: "image/svg+xml;charset=utf-8" })
      : await svgToPngBlob(svg);
  downloadBlob(blob, filename(ext));
  return blob;
}
