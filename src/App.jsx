import React, {
  useCallback,
  useEffect,
  useMemo,
  useId,
  useRef,
  useState,
} from "react";
import {
  Github,
  Moon,
  Sun,
  Undo2,
  Redo2,
  WandSparkles,
  RotateCcw,
  Layers,
  ScanLine,
  Image as ImageIcon,
  Paintbrush2,
  Download,
  Copy,
  Share2,
  Upload,
  Link2,
  Type,
  Wifi,
  Contact,
  Mail,
  Phone,
  Settings2,
  Info,
  Ellipsis,
  ChevronDown,
} from "lucide-react";
import { Notice } from "./components/ui/toast";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Textarea } from "./components/ui/textarea";
import { Label } from "./components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "./components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "./components/ui/tabs";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from "./components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "./components/ui/dialog";
import { Drawer, DrawerContent, DrawerTitle } from "./components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "./components/ui/dropdown-menu";
import DesignPanel, { Range } from "./components/DesignPanel";
import MobileNavigation from "./components/MobileNavigation";
import { Scanner, BatchDialog } from "./components/Tools";
import {
  DEFAULT_CONFIG,
  normalizeConfig,
  qrTypeConfig,
  TEMPLATES,
  encodeData,
  renderSVG,
  qrPreviewSource,
  exportQR,
  svgToPngBlob,
  downloadBlob,
} from "./lib/qr";
import { encodeConfigHash, decodeConfigHash } from "../js/core/hash";
import { templateStyle } from "./lib/templates";

const TYPES = {
  url: "网址链接",
  text: "纯文本",
  wifi: "Wi-Fi 网络",
  vcard: "电子名片",
  email: "电子邮箱",
  phone: "电话号码",
  maps: "地图位置",
  calendar: "日程活动",
  sms: "短信",
  social: "社交媒体主页",
  crypto: "加密货币地址",
};
const QUICK = [
  ["url", Link2, "网址链接"],
  ["text", Type, "纯文本"],
  ["wifi", Wifi, "Wi-Fi"],
  ["vcard", Contact, "电子名片"],
  ["email", Mail, "电子邮箱"],
  ["phone", Phone, "电话号码"],
];
function initialConfig() {
  return normalizeConfig(
    decodeConfigHash(location.hash.slice(1)) || DEFAULT_CONFIG,
  );
}
function useConfigHistory() {
  const [state, setState] = useState(() => ({
    past: [],
    config: initialConfig(),
    future: [],
  }));
  const editing = useRef(null);
  const update = useCallback(
    (patch) =>
      setState((s) => {
        const next = normalizeConfig(
          typeof patch === "function"
            ? patch(s.config)
            : { ...s.config, ...patch },
        );
        if (JSON.stringify(next) === JSON.stringify(s.config)) return s;
        const keys = typeof patch === "object" ? Object.keys(patch) : [];
        let group =
          keys.length === 1 &&
          [
            "values",
            "size",
            "fg",
            "bg",
            "gradientColor2",
            "logoSize",
            "logoMargin",
            "logoColor",
            "frameColor",
            "frameText",
          ].includes(keys[0])
            ? keys[0]
            : null;
        if (group === "values")
          group +=
            ":" +
            Object.keys(next.values)
              .filter((key) => next.values[key] !== s.config.values[key])
              .join(",");
        const now = Date.now();
        const previous = editing.current;
        const grouped =
          group && previous?.group === group && now - previous.time < 600;
        editing.current = group ? { group, time: now } : null;
        return {
          past: grouped ? s.past : [...s.past, s.config].slice(-50),
          config: next,
          future: [],
        };
      }),
    [],
  );
  const undo = useCallback(() => {
    editing.current = null;
    setState((s) =>
      s.past.length
        ? {
            past: s.past.slice(0, -1),
            config: s.past.at(-1),
            future: [s.config, ...s.future],
          }
        : s,
    );
  }, []);
  const redo = useCallback(() => {
    editing.current = null;
    setState((s) =>
      s.future.length
        ? {
            past: [...s.past, s.config],
            config: s.future[0],
            future: s.future.slice(1),
          }
        : s,
    );
  }, []);
  return { ...state, update, undo, redo };
}
function ToolButton({ label, children, ...props }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="smIcon" aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent className="hidden md:block">{label}</TooltipContent>
    </Tooltip>
  );
}
function useIsMobile() {
  const [mobile, setMobile] = useState(
    () => window.matchMedia?.("(max-width: 767px)").matches ?? false,
  );
  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 767px)");
    if (!query) return;
    const sync = () => setMobile(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return mobile;
}
function SizeSettings({ size, onChange, className = "pt-2" }) {
  return (
    <div className={className}>
      <Range
        label="二维码尺寸"
        value={size}
        min={200}
        max={1000}
        unit="px"
        onChange={onChange}
      />
      <div className="size-presets export-size-presets mt-3 grid grid-cols-3 gap-2">
        {[300, 600, 1000].map((value, i) => (
          <Button
            size="sm"
            key={value}
            variant={size === value ? "secondary" : "ghost"}
            aria-pressed={size === value}
            className="px-1 text-xs"
            onClick={() => onChange(value)}
          >
            {["标准", "高清", "超清"][i]} {value}
          </Button>
        ))}
      </div>
    </div>
  );
}
function ConfigManagement({ children }) {
  const contentId = useId();
  const [open, setOpen] = useState(false);
  return (
    <section className="config-management" aria-label="分享与配置管理">
      <button
        type="button"
        className="config-heading w-full"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="flex items-center gap-2">
          <Settings2 className="size-4" />
          分享与配置管理
        </span>
        <ChevronDown
          className={`size-4 text-muted-foreground ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div id={contentId} hidden={!open}>
        <div className="config-actions grid grid-cols-2 gap-2">
          {children}
        </div>
      </div>
    </section>
  );
}

function ContentFields({ config, update }) {
  const [touched, setTouched] = useState({});
  return (
    <div className="field-stack">
      {qrTypeConfig[config.type].fields.map((field) => {
        const value = config.values[field.id] ?? "";
        const invalid =
          touched[field.id] &&
          value &&
          ((field.id === "urlInput" && !/^https?:\/\//i.test(value)) ||
            (field.type === "email" &&
              !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)));
        const change = (next) =>
          update({ values: { ...config.values, [field.id]: next } });
        return (
          <div key={field.id} className="field">
            <Label htmlFor={field.id}>{field.label}</Label>
            {field.type === "select" ? (
              <Select value={value} onValueChange={change}>
                <SelectTrigger id={field.id} aria-label={field.label}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {field.options.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : config.type === "text" ? (
              <Textarea
                id={field.id}
                value={value}
                placeholder={field.placeholder}
                rows={4}
                onChange={(e) => change(e.target.value)}
                maxLength={5000}
              />
            ) : (
              <Input
                id={field.id}
                type={field.type === "url" ? "text" : field.type}
                value={value}
                placeholder={field.placeholder}
                maxLength={5000}
                autoComplete="off"
                aria-invalid={!!invalid}
                aria-describedby={invalid ? `${field.id}-error` : undefined}
                onBlur={() => setTouched((s) => ({ ...s, [field.id]: true }))}
                onChange={(e) => change(e.target.value)}
              />
            )}{" "}
            {invalid ? (
              <p
                id={`${field.id}-error`}
                role="status"
                className="text-xs text-destructive"
              >
                {field.type === "email"
                  ? "请输入有效的邮箱地址"
                  : "请包含完整网址，例如 https://example.com"}
              </p>
            ) : field.help ? (
              <p className="field-help">{field.help}</p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
export default function App() {
  const { config, update, undo, redo, past, future } = useConfigHistory();
  const isMobile = useIsMobile();
  const [tab, setTab] = useState("content"),
    [editorView, setEditorView] = useState("content"),
    [mode, setMode] = useState("generate"),
    [batch, setBatch] = useState(false),
    [busy, setBusy] = useState(false),
    [resetOpen, setResetOpen] = useState(false),
    [aboutOpen, setAboutOpen] = useState(false),
    [designOpen, setDesignOpen] = useState(false);
  const [theme, setTheme] = useState(() =>
    localStorage.getItem("qrtist_theme") === "dark" ? "dark" : "light",
  );
  const [notice, setNotice] = useState("");
  const [viewportHeight, setViewportHeight] = useState(
    () => window.innerHeight,
  );
  const compactDesignSnap = Math.min(0.9, Math.max(0.68, 500 / viewportHeight));
  const designSnapPoints = useMemo(
    () => [compactDesignSnap, 0.94],
    [compactDesignSnap],
  );
  const [designSnap, setDesignSnap] = useState(compactDesignSnap);
  const designExpanded = designSnap === 0.94;
  const openDesign = () => {
    setDesignSnap(compactDesignSnap);
    setDesignOpen(true);
  };
  const noticeTimer = useRef();
  const configFile = useRef();
  const editorScroll = useRef();
  const changeEditorView = (value) => {
    setEditorView(value);
    if (editorScroll.current) editorScroll.current.scrollTop = 0;
  };
  const moreTrigger = useRef();
  const menuDialogOpener = useRef();
  const designHandleGesture = useRef({ startX: 0, startY: 0, moved: false });
  const openFromMenu = (setOpen) => {
    menuDialogOpener.current = moreTrigger.current;
    setOpen(true);
  };
  const restoreMenuFocus = (event) => {
    if (menuDialogOpener.current?.isConnected) {
      event.preventDefault();
      menuDialogOpener.current.focus();
    }
    menuDialogOpener.current = null;
  };
  useEffect(() => {
    if (!isMobile) setDesignOpen(false);
  }, [isMobile]);
  useEffect(() => {
    const resize = () => setViewportHeight(window.innerHeight);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  useEffect(() => {
    setDesignSnap((point) => (point === 0.94 ? point : compactDesignSnap));
  }, [compactDesignSnap]);
  const notify = useCallback((message) => {
    setNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 4200);
  }, []);
  useEffect(() => () => clearTimeout(noticeTimer.current), []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("qrtist_theme", theme);
  }, [theme]);
  useEffect(() => {
    const handle = (e) => {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.key.toLowerCase() !== "z" ||
        /INPUT|TEXTAREA/.test(document.activeElement?.tagName)
      )
        return;
      e.preventDefault();
      e.shiftKey ? redo() : undo();
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [undo, redo]);
  const output = useMemo(() => {
    try {
      const svg = renderSVG(config);
      const dimensions = svg.match(
        /<svg\b[^>]*\bwidth="(\d+)"[^>]*\bheight="(\d+)"/,
      );
      return {
        svg,
        src: qrPreviewSource(svg),
        error: "",
        width: Number(dimensions?.[1] ?? config.size),
        height: Number(dimensions?.[2] ?? config.size),
      };
    } catch (error) {
      return { svg: "", src: "", error: error.message, width: 0, height: 0 };
    }
  }, [config]);
  const changeTab = (value) => {
    setTab(value);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const changeType = (type) => {
    if (type === config.type) return;
    update({
      type,
      values: Object.fromEntries(
        qrTypeConfig[type].fields.map((field) => [field.id, field.value ?? ""]),
      ),
    });
  };
  const applyTemplate = (t) => {
    update(templateStyle(t));
  };
  async function save(extension) {
    if (busy) return;
    setBusy(true);
    try {
      await exportQR(config, extension);
      notify(`${extension.toUpperCase()} 已保存`);
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function copyImage() {
    if (busy) return;
    setBusy(true);
    try {
      if (!navigator.clipboard?.write || !window.ClipboardItem)
        throw Error("当前浏览器不支持复制图片，请保存 PNG");
      const promise = svgToPngBlob(output.svg);
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": promise }),
      ]);
      notify("图片已复制");
    } catch (e) {
      notify(e.message || "复制失败，请保存 PNG");
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    try {
      const { logoDataUrl, ...shareConfig } = config;
      const link = `${location.href.split("#")[0]}#settings=${encodeConfigHash({ ...shareConfig, logoPreset: config.logoPreset === "custom" ? "none" : config.logoPreset })}`;
      await navigator.clipboard.writeText(link);
      notify(
        logoDataUrl
          ? "链接已复制；自定义 Logo 请通过配置文件分享"
          : "分享链接已复制",
      );
    } catch {
      notify("复制失败，请使用导出配置保存设置");
    }
  }
  async function importConfig(file) {
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw Error("配置文件请小于 5MB");
      const next = JSON.parse(await file.text());
      if (
        !next ||
        typeof next !== "object" ||
        Array.isArray(next) ||
        !TYPES[next.type]
      )
        throw Error("配置文件格式不正确");
      update(() => normalizeConfig(next));
      notify("配置已导入");
    } catch (e) {
      notify(e.message || "无法读取配置文件");
    }
  }
  const randomStyle = () => {
    const candidates = TEMPLATES.filter((template) =>
      Object.entries(templateStyle(template)).some(
        ([key, value]) => config[key] !== value,
      ),
    );
    applyTemplate(candidates[Math.floor(Math.random() * candidates.length)]);
  };
  return (
    <TooltipProvider delayDuration={250}>
      <Tabs
        value={tab}
        onValueChange={changeTab}
        className="app-frame"
        data-view={tab}
      >
        <header className="toolbar" aria-label="快捷工具">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="size-10 p-0 md:w-auto md:px-3 [&_svg]:size-6"
              >
                <a
                  href="https://github.com/Moewerry/qrtist"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="查看项目源码"
                >
                  <Github />
                  <span className="hidden md:inline">项目源码</span>
                </a>
              </Button>
            </TooltipTrigger>
            <TooltipContent className="hidden md:block">
              查看项目源码
            </TooltipContent>
          </Tooltip>
          <div className="flex-1" />
          {isMobile ? (
            <>
              <ToolButton label="撤销" disabled={!past.length} onClick={undo}>
                <Undo2 />
              </ToolButton>
              <ToolButton label="重做" disabled={!future.length} onClick={redo}>
                <Redo2 />
              </ToolButton>
              <ToolButton label="重置" onClick={() => setResetOpen(true)}>
                <RotateCcw />
              </ToolButton>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    ref={moreTrigger}
                    variant="ghost"
                    size="smIcon"
                    aria-label="更多工具"
                  >
                    <Ellipsis />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onSelect={() =>
                      setTheme(theme === "dark" ? "light" : "dark")
                    }
                  >
                    {theme === "dark" ? <Sun /> : <Moon />}
                    {theme === "dark" ? "浅色模式" : "深色模式"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => openFromMenu(setAboutOpen)}>
                    <Info />
                    关于本站
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <ToolButton label="重置" onClick={() => setResetOpen(true)}>
                <RotateCcw />
              </ToolButton>
              <ToolButton
                label={theme === "dark" ? "浅色模式" : "深色模式"}
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                {theme === "dark" ? <Sun /> : <Moon />}
              </ToolButton>
              <ToolButton label="关于本站" onClick={() => setAboutOpen(true)}>
                <Info />
              </ToolButton>
            </>
          )}
        </header>
        <main
          className="workspace"
          data-mode={mode}
          data-editor-view={editorView}
        >
          <div className="editor-panel">
            {!isMobile && (
              <Tabs
                value={editorView}
                onValueChange={changeEditorView}
                className="editor-navigation"
              >
                <TabsList aria-label="编辑面板">
                  <TabsTrigger
                    value="content"
                    id="editor-content-tab"
                    aria-controls="editor-content-panel"
                  >
                    <ScanLine />
                    内容
                  </TabsTrigger>
                  <TabsTrigger
                    value="design"
                    id="editor-style-tab"
                    aria-controls="editor-style-panel"
                  >
                    <Paintbrush2 />
                    样式
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            )}
            <div className="editor-scroll" ref={editorScroll}>
              <section
                className="panel content-panel"
                aria-label="二维码内容"
                id={!isMobile ? "editor-content-panel" : undefined}
                role={!isMobile ? "tabpanel" : undefined}
                aria-labelledby={!isMobile ? "editor-content-tab" : undefined}
                tabIndex={!isMobile ? 0 : undefined}
                hidden={!isMobile && editorView !== "content"}
              >
                {!isMobile && (
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="panel-title">
                        <ScanLine />
                        二维码内容
                      </h2>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="批量制作"
                      onClick={() => setBatch(true)}
                    >
                      <Layers />
                      <span className="hidden min-[360px]:inline">批量</span>
                    </Button>
                  </div>
                )}
                <Tabs
                  value={mode}
                  onValueChange={(value) => {
                    setMode(value);
                    setTab("content");
                    setEditorView("content");
                  }}
                  className={isMobile ? "mb-6" : "my-6"}
                >
                  <TabsList className="mode-switch w-full">
                    <TabsTrigger value="generate" className="flex-1">
                      制作二维码
                    </TabsTrigger>
                    <TabsTrigger value="scan" className="flex-1">
                      识别二维码
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
                {mode === "scan" ? (
                  <Scanner
                    active={
                      (isMobile ? tab === "content" : editorView === "content") &&
                      !aboutOpen &&
                      !resetOpen &&
                      !batch &&
                      !designOpen
                    }
                    onUseText={(text) => {
                      update({ type: "text", values: { textInput: text } });
                      setMode("generate");
                      changeTab("preview");
                    }}
                    notify={notify}
                  />
                ) : (
                  <div className="field-stack">
                    <div className="content-type-grid grid grid-cols-3 gap-2">
                      {QUICK.map(([type, Icon, label]) => (
                        <Button
                          key={type}
                          variant="ghost"
                          className="choice flex-col gap-2 py-3"
                          aria-pressed={config.type === type}
                          onClick={() => changeType(type)}
                        >
                          <Icon className="size-4" />
                          {label}
                        </Button>
                      ))}
                    </div>
                    <div className="field">
                      <Label htmlFor="content-type">更多内容类型</Label>
                      <Select value={config.type} onValueChange={changeType}>
                        <SelectTrigger
                          id="content-type"
                          aria-label="选择二维码内容类型"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(TYPES).map(([key, label]) => (
                            <SelectItem key={key} value={key}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <ContentFields
                      key={config.type}
                      config={config}
                      update={update}
                    />
                    {isMobile && (
                      <SizeSettings
                        size={config.size}
                        onChange={(size) => update({ size })}
                      />
                    )}
                    <ConfigManagement>
                      <Button variant="secondary" onClick={share}>
                        <Share2 />
                        分享链接
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() =>
                          downloadBlob(
                            new Blob([JSON.stringify(config, null, 2)], {
                              type: "application/json",
                            }),
                            "qrtist-config.json",
                          )
                        }
                      >
                        <Download />
                        导出配置
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => configFile.current.click()}
                      >
                        <Upload />
                        导入配置
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => setResetOpen(true)}
                      >
                        <RotateCcw />
                        重置设置
                      </Button>
                    </ConfigManagement>
                    {isMobile && (
                      <div className="grid gap-1">
                        <Button onClick={() => changeTab("preview")}>
                          <ImageIcon />
                          开始预览
                        </Button>
                        <Button
                          variant="link"
                          size="sm"
                          className="justify-self-center text-accent-foreground"
                          onClick={() => setBatch(true)}
                        >
                          <Layers />
                          批量制作二维码
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </section>
              {!isMobile && (
                <DesignPanel
                  config={config}
                  update={update}
                  applyTemplate={applyTemplate}
                  notify={notify}
                  id="editor-style-panel"
                  role="tabpanel"
                  aria-labelledby="editor-style-tab"
                  tabIndex={0}
                  hidden={editorView !== "design"}
                  actions={
                    <Button variant="secondary" size="sm" onClick={randomStyle}>
                      <WandSparkles />
                      随机样式
                    </Button>
                  }
                />
              )}
            </div>
          </div>
          <section className="panel preview-panel" aria-label="实时预览">
            <div className="preview-heading flex items-center justify-between gap-3">
              {!isMobile && (
                <>
                  <div>
                    <h2 className="panel-title">
                      <ImageIcon />
                      实时预览
                    </h2>
                  </div>
                  <span className="preview-size shrink-0 text-xs tabular-nums text-muted-foreground">
                    {output.svg ? `${output.width} × ${output.height}px` : "—"}
                  </span>
                  <div className="preview-history" aria-label="历史操作">
                    <ToolButton
                      label="撤销"
                      disabled={!past.length}
                      onClick={undo}
                    >
                      <Undo2 />
                    </ToolButton>
                    <ToolButton
                      label="重做"
                      disabled={!future.length}
                      onClick={redo}
                    >
                      <Redo2 />
                    </ToolButton>
                  </div>
                </>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="preview-random text-accent-foreground"
                onClick={randomStyle}
              >
                <WandSparkles />
                随机样式
              </Button>
            </div>
            <div className="preview-stage" aria-live="polite">
              {output.src ? (
                <img className="qr-art" src={output.src} alt="当前二维码预览" />
              ) : (
                <p
                  role="alert"
                  className="px-3 text-center text-sm text-muted-foreground"
                >
                  {output.error}
                </p>
              )}
            </div>
            <div className="preview-footer">
              {!isMobile && (
                <SizeSettings
                  className="export-settings"
                  size={config.size}
                  onChange={(size) => update({ size })}
                />
              )}
              <div className="preview-actions grid gap-3" role="group" aria-label="保存与导出">
                <Button
                  size="lg"
                  disabled={!output.svg || busy}
                  onClick={() => save("png")}
                >
                  <Download />
                  保存 PNG
                </Button>
                <div className="preview-secondary-actions grid grid-cols-2 gap-3">
                  <Button
                    variant="secondary"
                    disabled={!output.svg || busy}
                    onClick={() => save("svg")}
                  >
                    下载 SVG
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={!output.svg || busy}
                    onClick={copyImage}
                  >
                    <Copy />
                    复制图片
                  </Button>
                </div>
              </div>
            </div>
            <Button
              variant="outline"
              className="mt-3 w-full md:hidden"
              onClick={openDesign}
            >
              <Paintbrush2 />
              调整样式
            </Button>
          </section>
        </main>
        <MobileNavigation active={tab} />
        <input
          ref={configFile}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="导入配置文件"
          onChange={(e) => {
            importConfig(e.target.files[0]);
            e.target.value = "";
          }}
        />
        <BatchDialog
          open={batch}
          onOpenChange={setBatch}
          config={config}
          notify={notify}
        />
        <Dialog open={resetOpen} onOpenChange={setResetOpen}>
          <DialogContent
            className="max-w-sm gap-6 bg-card p-6 md:max-w-[360px]"
            onCloseAutoFocus={restoreMenuFocus}
          >
            <DialogHeader className="gap-3">
              <DialogTitle>重置二维码？</DialogTitle>
              <DialogDescription>
                内容和样式将恢复默认，操作后仍可撤销。
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="grid grid-cols-2 gap-3 sm:grid">
              <Button variant="secondary" onClick={() => setResetOpen(false)}>
                取消
              </Button>
              <Button
                onClick={() => {
                  update(() => DEFAULT_CONFIG);
                  setResetOpen(false);
                }}
              >
                重置
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {isMobile && (
          <Drawer
            open={designOpen}
            onOpenChange={setDesignOpen}
            snapPoints={designSnapPoints}
            activeSnapPoint={designSnap}
            setActiveSnapPoint={setDesignSnap}
            snapToSequentialPoint
            dismissible={false}
            fixed
            fadeFromIndex={0}
          >
            <DrawerContent
              className="design-sheet"
              data-expanded={designExpanded}
              aria-describedby={undefined}
              onEscapeKeyDown={() => setDesignOpen(false)}
              onPointerDownOutside={() => setDesignOpen(false)}
            >
              <button
                type="button"
                className="design-sheet-handle"
                aria-label={designExpanded ? "收起样式面板" : "展开样式面板"}
                aria-expanded={designExpanded}
                onPointerDownCapture={(event) => {
                  designHandleGesture.current = {
                    startX: event.clientX,
                    startY: event.clientY,
                    moved: false,
                  };
                }}
                onPointerMoveCapture={(event) => {
                  const gesture = designHandleGesture.current;
                  if (
                    Math.hypot(
                      event.clientX - gesture.startX,
                      event.clientY - gesture.startY,
                    ) > 6
                  ) {
                    designHandleGesture.current.moved = true;
                  }
                }}
                onPointerUpCapture={(event) => {
                  const gesture = designHandleGesture.current;
                  if (
                    Math.hypot(
                      event.clientX - gesture.startX,
                      event.clientY - gesture.startY,
                    ) > 6
                  ) {
                    gesture.moved = true;
                  }
                }}
                onClick={(event) => {
                  const dragged = designHandleGesture.current.moved;
                  if (dragged && event.detail > 0) return;
                  setDesignSnap(designExpanded ? compactDesignSnap : 0.94);
                }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                    event.preventDefault();
                    setDesignSnap(
                      event.key === "ArrowUp" ? 0.94 : compactDesignSnap,
                    );
                  }
                }}
              >
                <span aria-hidden="true" />
              </button>
              <div className="design-sheet-heading">
                <DrawerTitle>样式设计</DrawerTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDesignOpen(false)}
                  data-vaul-no-drag
                >
                  完成
                </Button>
              </div>
              <div className="design-sheet-preview">
                {output.src ? (
                  <img src={output.src} alt="样式实时预览" />
                ) : (
                  <p role="alert">{output.error}</p>
                )}
                <div className="design-sheet-actions" data-vaul-no-drag>
                  <Button variant="ghost" size="sm" onClick={randomStyle}>
                    <WandSparkles />
                    随机样式
                  </Button>
                  <div className="design-sheet-history">
                    <ToolButton
                      label="撤销"
                      disabled={!past.length}
                      onClick={undo}
                    >
                      <Undo2 />
                    </ToolButton>
                    <ToolButton
                      label="重做"
                      disabled={!future.length}
                      onClick={redo}
                    >
                      <Redo2 />
                    </ToolButton>
                  </div>
                </div>
              </div>
              <div
                className="design-sheet-controls"
                data-vaul-no-drag={designExpanded ? "" : undefined}
              >
                <DesignPanel
                  config={config}
                  update={update}
                  applyTemplate={applyTemplate}
                  notify={notify}
                  showTitle={false}
                  onSectionsChange={(sections) => {
                    if (sections.length) setDesignSnap(0.94);
                  }}
                />
              </div>
            </DrawerContent>
          </Drawer>
        )}
        <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
          <DialogContent onCloseAutoFocus={restoreMenuFocus}>
            <DialogHeader>
              <DialogTitle>关于本站</DialogTitle>
              <DialogDescription>
                本站基于开源项目{" "}
                <a
                  href="https://github.com/scmlewis/qrtist"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline underline-offset-4"
                >
                  QRtist
                </a>{" "}
                修改，支持二维码生成、识别与批量制作。
              </DialogDescription>
            </DialogHeader>
            <p className="text-sm leading-relaxed text-muted-foreground">
              感谢原作者{" "}
              <a
                href="https://github.com/scmlewis"
                target="_blank"
                rel="noreferrer"
                className="text-primary underline underline-offset-4"
              >
                scmlewis
              </a>{" "}
              及开源社区的贡献与分享。
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              在浏览器中完成制作与识别，内容无需上传。更多实用工具，请访问{" "}
              <a
                href="https://breadog.cn"
                target="_blank"
                rel="noreferrer"
                className="text-primary underline underline-offset-4"
              >
                面包狗站
              </a>。
            </p>
          </DialogContent>
        </Dialog>
        <Notice message={notice} onDismiss={() => setNotice("")} />
      </Tabs>
    </TooltipProvider>
  );
}
