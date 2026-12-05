import { useCallback, useEffect, useRef, useState } from "react";
import {
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  Loader2,
  ScanLine,
  Upload,
} from "lucide-react";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { Badge } from "./ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { downloadBlob, renderSVG, svgToPngBlob } from "../lib/qr";

const MAX_BATCH_ITEMS = 100;
const pause = () => new Promise((resolve) => setTimeout(resolve, 0));
const svgSource = (svg) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const escapeXML = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[character],
  );
const safeFilename = (value) =>
  String(value || "qr")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/^\.+/, "")
    .slice(0, 80) || "qr";
const defaultLabel = (index) => `qr-${String(index + 1).padStart(3, "0")}`;

function readDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("无法读取文件，请重新选择。"));
    reader.readAsDataURL(file);
  });
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("无法打开这张图片，请尝试 PNG 或 JPG 文件。"));
    image.src = source;
  });
}

function contentType(value) {
  if (/^https?:\/\//i.test(value)) return "网址链接";
  if (/^WIFI:/i.test(value)) return "Wi-Fi 网络";
  if (/^BEGIN:VCARD/i.test(value)) return "电子名片";
  if (/^BEGIN:VCALENDAR/i.test(value)) return "日程活动";
  if (/^mailto:/i.test(value)) return "电子邮箱";
  if (/^tel:/i.test(value)) return "电话号码";
  return "文本内容";
}

function webLink(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function Scanner({ onUseText, notify, active = true }) {
  const inputRef = useRef(null);
  const generation = useRef(0);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [image, setImage] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  useEffect(
    () => () => {
      generation.current += 1;
    },
    [],
  );

  const scanFile = useCallback(async (file) => {
    if (!file) return;
    const token = ++generation.current;
    setResult("");
    setError("");
    setImage("");
    if (
      !/^image\/(png|jpe?g|svg\+xml|webp)$/i.test(file.type) &&
      !/\.(png|jpe?g|svg|webp)$/i.test(file.name)
    ) {
      setBusy(false);
      setError("请选择 PNG、JPG、SVG 或 WebP 图片。");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setBusy(false);
      setError("图片超过 20 MB，请压缩后重试。");
      return;
    }
    setBusy(true);
    try {
      const source = await readDataURL(file);
      const decodedImage = await loadImage(source);
      if (token !== generation.current) return;
      setImage(source);
      await pause();
      if (token !== generation.current) return;
      const scale = Math.min(
        1,
        2400 / Math.max(decodedImage.naturalWidth, decodedImage.naturalHeight),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(decodedImage.naturalWidth * scale));
      canvas.height = Math.max(
        1,
        Math.round(decodedImage.naturalHeight * scale),
      );
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context)
        throw new Error("当前浏览器无法读取图片，请换用其他浏览器。");
      context.drawImage(decodedImage, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      const { default: jsQR } = await import("jsqr");
      const code = jsQR(pixels.data, pixels.width, pixels.height, {
        inversionAttempts: "attemptBoth",
      });
      if (token !== generation.current) return;
      if (code?.data) {
        setResult(code.data);
      }
      else setError("未识别到二维码，请使用清晰、完整的二维码图片。");
    } catch (failure) {
      if (token === generation.current)
        setError(failure.message || "图片识别失败，请换一张图片重试。");
    } finally {
      if (token === generation.current) setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    const pasteImage = (event) => {
      if (
        event.defaultPrevented ||
        event.target?.closest?.(
          'input, textarea, [role="textbox"], [contenteditable]:not([contenteditable="false"])',
        )
      )
        return;
      const clipboard = event.clipboardData;
      const file =
        Array.from(clipboard?.items ?? [])
          .filter((item) => item.kind === "file" && /^image\//i.test(item.type))
          .map((item) => item.getAsFile())
          .find(Boolean) ??
        Array.from(clipboard?.files ?? []).find((item) =>
          /^image\//i.test(item.type),
        );
      if (!file) return;
      event.preventDefault();
      void scanFile(file);
    };
    window.addEventListener("paste", pasteImage);
    return () => window.removeEventListener("paste", pasteImage);
  }, [active, scanFile]);

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(result);
      notify?.("识别结果已复制");
    } catch {
      notify?.("复制失败，请选中识别结果手动复制。", "error");
    }
  }

  const link = webLink(result);
  return (
    <div className="space-y-5">
      <div
        role="group"
        aria-label="拖拽或粘贴二维码图片"
        tabIndex={0}
        className={`flex min-h-44 flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-5 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary md:gap-2.5 ${dragging ? "border-primary bg-primary/5" : "border-border/80 bg-muted/30"}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          scanFile(event.dataTransfer.files[0]);
        }}
      >
        {busy ? (
          <Loader2
            className="size-7 animate-spin text-primary"
            aria-hidden="true"
          />
        ) : (
          <ImagePlus className="size-7 text-primary" aria-hidden="true" />
        )}
        <p className="text-sm font-medium" role="status">
          {busy ? "正在识别图片…" : "拖拽图片到此处，或粘贴截图"}
        </p>
        <p className="-mt-2 text-xs leading-relaxed text-muted-foreground md:hidden">
          <span className="block">支持 PNG、JPG、SVG、WebP；</span>
          <span className="block">在本地解析，图片不会上传。</span>
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="size-4" aria-hidden="true" />
          {image ? "更换图片" : "选择图片"}
        </Button>
        <p className="hidden text-xs leading-relaxed text-muted-foreground md:block">
          <span className="block">支持 PNG、JPG、SVG、WebP；</span>
          <span className="block">在本地解析，图片不会上传。</span>
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/svg+xml,image/webp"
          className="hidden"
          aria-label="上传二维码图片"
          onChange={(event) => {
            scanFile(event.target.files[0]);
            event.target.value = "";
          }}
        />
      </div>
      {image && (
        <div className="rounded-xl bg-muted/40 p-4">
          <img
            src={image}
            alt="待识别的二维码图片"
            className="mx-auto max-h-64 max-w-full rounded-lg object-contain"
          />
        </div>
      )}
      {error && (
        <p
          className="rounded-lg bg-destructive/5 p-3 text-sm leading-relaxed text-destructive"
          role="alert"
        >
          {error}
        </p>
      )}
      {result && (
        <div className="space-y-3" aria-live="polite">
          <Badge variant="secondary">
            <ScanLine className="mr-1.5 size-3.5" aria-hidden="true" />
            {contentType(result)}
          </Badge>
          <p className="select-text whitespace-pre-wrap break-all rounded-xl bg-muted/50 p-4 text-sm leading-relaxed">
            {result}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={copyResult}
            >
              <Copy className="size-4" aria-hidden="true" />
              复制结果
            </Button>
            {link && (
              <Button variant="outline" size="sm" asChild>
                <a href={link} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="size-4" aria-hidden="true" />
                  打开链接
                </a>
              </Button>
            )}
            <Button type="button" size="sm" onClick={() => onUseText(result)}>
              用此内容制作
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// RFC 4180-style quoting, including embedded commas/newlines and escaped quotes.
export function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const source = String(text).replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === '"') {
      if (quoted && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (quoted || !cell.trim()) quoted = !quoted;
      else cell += character;
    } else if (character === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some((value) => value.length)) rows.push(row);
      row = [];
      cell = "";
    } else cell += character;
  }
  if (quoted) throw new Error("CSV 中存在未闭合的引号，请检查文件内容。");
  row.push(cell.trim());
  if (row.some((value) => value.length)) rows.push(row);
  if (!rows.length) return [];
  const headers = rows[0].map((value) => value.toLowerCase());
  const hasHeaders = headers.includes("data");
  const dataIndex = hasHeaders ? headers.indexOf("data") : 0;
  const labelIndex = hasHeaders ? headers.indexOf("label") : -1;
  const colorIndex = hasHeaders ? headers.indexOf("color") : -1;
  return rows
    .slice(hasHeaders ? 1 : 0)
    .filter((values) => values[dataIndex]?.trim())
    .map((values, index) => ({
      data: values[dataIndex].trim(),
      label: values[labelIndex]?.trim() || defaultLabel(index),
      color: /^#[0-9a-f]{6}$/i.test(values[colorIndex] || "")
        ? values[colorIndex]
        : null,
    }));
}

export function BatchDialog({ open, onOpenChange, config, notify }) {
  const csvInput = useRef(null);
  const generation = useRef(0);
  const [tab, setTab] = useState("paste");
  const [text, setText] = useState("");
  const [csvItems, setCsvItems] = useState([]);
  const [csvName, setCsvName] = useState("");
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const configKey = JSON.stringify(config);

  useEffect(() => {
    generation.current += 1;
    setBusy("");
    setProgress("");
    setItems([]);
  }, [configKey]);
  useEffect(() => {
    if (!open) {
      generation.current += 1;
      setBusy("");
      setProgress("");
    }
  }, [open]);
  useEffect(
    () => () => {
      generation.current += 1;
    },
    [],
  );

  function invalidate() {
    setItems([]);
    setError("");
  }

  async function readCSV(file) {
    if (!file) return;
    invalidate();
    const token = ++generation.current;
    if (file.size > 2 * 1024 * 1024) {
      setError("CSV 超过 2 MB，请减少记录后重试。");
      return;
    }
    setBusy("read");
    try {
      const parsed = parseCSV(await file.text());
      if (token !== generation.current) return;
      setCsvItems(parsed);
      setCsvName(file.name);
      if (!parsed.length) setError("文件中没有可用内容，请检查 data 列。");
    } catch (failure) {
      if (token === generation.current) {
        setCsvItems([]);
        setCsvName("");
        setError(failure.message || "CSV 文件读取失败。");
      }
    } finally {
      if (token === generation.current) setBusy("");
    }
  }

  const candidates =
    tab === "csv"
      ? csvItems
      : text
          .split(/\r?\n/)
          .map((value) => value.trim())
          .filter(Boolean)
          .map((data, index) => ({
            data,
            label: defaultLabel(index),
            color: null,
          }));

  async function generate() {
    if (busy) return;
    const token = ++generation.current;
    setError("");
    setItems([]);
    if (!candidates.length) {
      setError("请先输入内容或上传 CSV 文件。");
      return;
    }
    const limited = candidates.slice(0, MAX_BATCH_ITEMS);
    if (candidates.length > MAX_BATCH_ITEMS)
      notify?.("每批最多 100 条，本次使用前 100 条。", "warning");
    setBusy("generate");
    const rendered = [];
    let failures = 0;
    try {
      for (let index = 0; index < limited.length; index += 1) {
        if (token !== generation.current) return;
        setProgress(`${index + 1} / ${limited.length}`);
        const item = limited[index];
        try {
          const svg = await renderSVG(
            { ...config, ...(item.color ? { fg: item.color } : {}) },
            item.data,
          );
          if (!svg) throw new Error("二维码无法生成");
          rendered.push({ ...item, svg, source: svgSource(svg) });
        } catch {
          failures += 1;
        }
        if (index % 5 === 0) await pause();
      }
      if (token !== generation.current) return;
      setItems(rendered);
      if (failures)
        setError(
          `${failures} 条内容无法生成，可能超出二维码容量。已保留其余 ${rendered.length} 条。`,
        );
      else notify?.(`已生成 ${rendered.length} 个二维码`);
    } catch (failure) {
      if (token === generation.current)
        setError(failure.message || "批量生成失败，请重试。");
    } finally {
      if (token === generation.current) {
        setBusy("");
        setProgress("");
      }
    }
  }

  async function downloadZIP() {
    if (!items.length || busy) return;
    const token = ++generation.current;
    setBusy("zip");
    setError("");
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      for (let index = 0; index < items.length; index += 1) {
        if (token !== generation.current) return;
        setProgress(`${index + 1} / ${items.length}`);
        const item = items[index];
        const blob = await svgToPngBlob(item.svg);
        // Number prefixes keep duplicate labels from overwriting one another.
        zip.file(
          `${String(index + 1).padStart(3, "0")}-${safeFilename(item.label)}.png`,
          blob,
        );
        await pause();
      }
      const blob = await zip.generateAsync({ type: "blob" });
      if (token !== generation.current) return;
      downloadBlob(blob, "qrtist-batch.zip");
      notify?.("ZIP 文件已导出");
    } catch (failure) {
      if (token === generation.current)
        setError(failure.message || "打包失败，请重试。");
    } finally {
      if (token === generation.current) {
        setBusy("");
        setProgress("");
      }
    }
  }

  function downloadSheet() {
    if (!items.length || busy) return;
    const columns = Math.min(4, items.length);
    const cell = 220;
    const rowHeight = 252;
    const padding = 20;
    const width = columns * cell + padding * 2;
    const height = Math.ceil(items.length / columns) * rowHeight + padding * 2;
    const cells = items
      .map((item, index) => {
        const x = padding + (index % columns) * cell;
        const y = padding + Math.floor(index / columns) * rowHeight;
        return `<image href="${escapeXML(item.source)}" x="${x}" y="${y}" width="200" height="200" preserveAspectRatio="xMidYMid meet"/><text x="${x + 100}" y="${y + 222}" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#0f172a">${escapeXML(item.label.slice(0, 28))}</text>`;
      })
      .join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#ffffff"/>${cells}</svg>`;
    downloadBlob(
      new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
      "qrtist-sheet.svg",
    );
    notify?.("二维码排版图已导出");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="batch-dialog bg-card flex max-h-[calc(100dvh_-_2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl md:max-w-xl">
        <DialogHeader className="shrink-0 p-5 pb-0 pr-12">
          <DialogTitle>批量制作二维码</DialogTitle>
          <DialogDescription>
            沿用当前样式，每批最多 100 条，文件均在本机生成。
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5">
          <Tabs
            value={tab}
            onValueChange={(value) => {
              setTab(value);
              invalidate();
            }}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="paste" disabled={Boolean(busy)}>
                粘贴列表
              </TabsTrigger>
              <TabsTrigger value="csv" disabled={Boolean(busy)}>
                上传 CSV
              </TabsTrigger>
            </TabsList>
            <TabsContent value="paste" className="mt-4 space-y-2">
              <Label htmlFor="batch-list">每行一条网址或文本</Label>
              <Textarea
                id="batch-list"
                rows={5}
                value={text}
                maxLength={200000}
                disabled={Boolean(busy)}
                placeholder={"https://example.com\n欢迎使用二维码工具！"}
                onChange={(event) => {
                  setText(event.target.value);
                  invalidate();
                }}
                className="resize-y"
              />
            </TabsContent>
            <TabsContent value="csv" className="mt-4 space-y-3">
              <div
                className={`flex min-h-36 flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-4 text-center ${dragging ? "border-primary bg-primary/5" : "border-border bg-muted/30"}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!busy) setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  if (!busy) readCSV(event.dataTransfer.files[0]);
                }}
              >
                <p className="break-all text-sm">
                  {csvName || "拖放 CSV 文件到这里"}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  data 为内容，label 为标签，color 为十六进制颜色；后两列可选。
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={Boolean(busy)}
                  onClick={() => csvInput.current?.click()}
                >
                  <Upload className="size-4" aria-hidden="true" />
                  选择 CSV 文件
                </Button>
                <input
                  ref={csvInput}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  aria-label="上传 CSV 列表"
                  onChange={(event) => {
                    readCSV(event.target.files[0]);
                    event.target.value = "";
                  }}
                />
              </div>
            </TabsContent>
          </Tabs>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {candidates.length
                ? `已输入 ${candidates.length} 条${candidates.length > 100 ? "，将使用前 100 条" : ""}`
                : "输入内容后生成预览"}
            </p>
            <Button
              type="button"
              onClick={generate}
              disabled={Boolean(busy) || !candidates.length}
            >
              {busy === "generate" && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              {busy === "generate" ? "正在生成" : "生成预览"}
            </Button>
          </div>
          {busy && (
            <p className="text-sm text-muted-foreground" role="status">
              {busy === "read"
                ? "正在读取 CSV…"
                : busy === "zip"
                  ? "正在打包 PNG…"
                  : "正在生成二维码…"}{" "}
              {progress}
            </p>
          )}
          {error && (
            <p
              className="rounded-lg bg-destructive/5 p-3 text-sm leading-relaxed text-destructive"
              role="alert"
            >
              {error}
            </p>
          )}
          {items.length > 0 && (
            <section aria-label="批量二维码预览" className="space-y-3">
              <p className="text-sm font-medium">
                预览 · {items.length} 个二维码
              </p>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {items.map((item, index) => (
                  <div
                    key={`${index}-${item.data}`}
                    className="min-w-0 space-y-2 text-center"
                  >
                    <div className="flex aspect-square items-center justify-center rounded-xl bg-muted/40 p-3">
                      <img
                        src={item.source}
                        alt={`二维码：${item.label}`}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <p
                      title={item.label}
                      className="truncate text-xs text-muted-foreground"
                    >
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
        {items.length > 0 && (
          <DialogFooter className="shrink-0 gap-2 p-5 pt-0 sm:flex-wrap">
            <Button
              type="button"
              variant="outline"
              disabled={Boolean(busy)}
              onClick={downloadSheet}
            >
              下载排版图 SVG
            </Button>
            <Button
              type="button"
              disabled={Boolean(busy)}
              onClick={downloadZIP}
            >
              {busy === "zip" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="size-4" aria-hidden="true" />
              )}
              打包下载 PNG
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
