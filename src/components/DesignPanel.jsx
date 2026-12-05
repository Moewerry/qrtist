import React, { useMemo, useRef, useState } from "react";
import { Paintbrush2, Upload } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Slider } from "./ui/slider";
import { Switch } from "./ui/switch";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "./ui/accordion";
import { DEFAULT_CONFIG, TEMPLATES, renderSVG } from "../lib/qr";
import { templateStyle } from "../lib/templates";

export function ColorField({ label, value, onChange, id }) {
  const [draft, setDraft] = useState(value);
  React.useEffect(() => setDraft(value), [value]);
  return (
    <div className="field">
      <Label htmlFor={id}>{label}</Label>
      <div className="color-field">
        <input
          aria-label={`${label}取色器`}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <Input
          id={id}
          value={draft}
          spellCheck={false}
          maxLength={7}
          onChange={(e) => {
            setDraft(e.target.value);
            if (/^#[\da-f]{6}$/i.test(e.target.value)) onChange(e.target.value);
          }}
          onBlur={() => setDraft(value)}
          className="font-mono"
        />
      </div>
    </div>
  );
}
function Choices({ label, value, options, onChange }) {
  return (
    <div className="field">
      <Label>{label}</Label>
      <div className="choice-grid" role="group" aria-label={label}>
        {options.map(([key, text]) => (
          <Button
            key={key}
            variant="ghost"
            className="choice"
            aria-pressed={key === value}
            onClick={() => onChange(key)}
          >
            {text}
          </Button>
        ))}
      </div>
    </div>
  );
}
function Template({ template, selected, onClick }) {
  const src = useMemo(() => {
    try {
      const svg = renderSVG({
        ...DEFAULT_CONFIG,
        ...templateStyle(template),
        size: 600,
      });
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } catch {
      return "";
    }
  }, [template]);
  return (
    <Button
      variant="ghost"
      className="template-choice"
      aria-pressed={selected}
      onClick={onClick}
      title={template.mood}
    >
      <img src={src} alt="" width="112" height="112" />
      <span>{template.name}</span>
    </Button>
  );
}
export default function DesignPanel({
  config,
  update,
  applyTemplate,
  showTitle = true,
  defaultSections = ["logo"],
  onSectionsChange,
  notify,
  actions,
  ...sectionProps
}) {
  const upload = useRef();
  const uploadVersion = useRef(0);
  React.useEffect(() => {
    uploadVersion.current++;
  }, [config.logoPreset, config.logoDataUrl]);
  React.useEffect(
    () => () => {
      uploadVersion.current++;
    },
    [],
  );
  async function uploadLogo(file) {
    if (!file) return;
    const version = ++uploadVersion.current;
    if (
      !/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file.type) ||
      file.size > 3 * 1024 * 1024
    ) {
      notify("请选择 3MB 以内的 PNG、JPG、WebP 或 SVG 图片");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (version === uploadVersion.current)
        update({ logoPreset: "custom", logoDataUrl: reader.result });
    };
    reader.onerror = () => notify("读取图片失败");
    reader.readAsDataURL(file);
  }
  return (
    <section
      className="panel design-panel"
      aria-label="样式设计"
      {...sectionProps}
    >
      {showTitle && (
        <div className="design-panel-heading">
          <h2 className="panel-title">
            <Paintbrush2 />
            样式设计
          </h2>
          {actions}
        </div>
      )}
      <Accordion
        type="multiple"
        defaultValue={defaultSections}
        onValueChange={onSectionsChange}
        className="mt-4"
      >
        <AccordionItem value="logo">
          <AccordionTrigger>中心 Logo</AccordionTrigger>
          <AccordionContent data-vaul-no-drag>
            <div className="field-stack">
              <Choices
                label="Logo 图案"
                value={config.logoPreset}
                onChange={(logoPreset) => {
                  uploadVersion.current++;
                  update({ logoPreset });
                }}
                options={[
                  ["none", "无 Logo"],
                  ["scan-text", "扫一扫"],
                  ["chat-bubble", "聊天"],
                  ["wifi-icon", "Wi-Fi"],
                  ["heart", "爱心"],
                  ["gift", "礼物"],
                  ["map-pin", "位置"],
                  ["sparkles-icon", "星芒"],
                  ["globe", "网站"],
                  ["scan-brackets", "扫码框"],
                  ["instagram", "Instagram"],
                  ["youtube", "YouTube"],
                  ...(config.logoDataUrl ? [["custom", "自定义"]] : []),
                ]}
              />
              <input
                ref={upload}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                className="hidden"
                aria-label="上传 Logo 文件"
                onChange={(e) => {
                  uploadLogo(e.target.files[0]);
                  e.target.value = "";
                }}
              />
              <Button variant="outline" onClick={() => upload.current.click()}>
                <Upload />
                上传 Logo
              </Button>
              {config.logoPreset !== "none" && (
                <>
                  <ColorField
                    id="logoColor"
                    label="Logo 颜色"
                    value={config.logoColor}
                    onChange={(logoColor) => update({ logoColor })}
                  />
                  <Range
                    label="Logo 大小"
                    value={config.logoSize}
                    min={10}
                    max={30}
                    unit="%"
                    onChange={(logoSize) => update({ logoSize })}
                  />
                  <Range
                    label="Logo 留白"
                    value={config.logoMargin}
                    min={0}
                    max={50}
                    unit="px"
                    onChange={(logoMargin) => update({ logoMargin })}
                  />
                </>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="frame">
          <AccordionTrigger>外框与底部标语</AccordionTrigger>
          <AccordionContent data-vaul-no-drag>
            <div className="field-stack">
              <Choices
                label="外框样式"
                value={config.frame}
                onChange={(frame) => update({ frame })}
                options={[
                  ["none", "无外框"],
                  ["simple", "细线"],
                  ["rounded-rect", "圆角"],
                  ["thick-border", "粗边"],
                  ["double", "双线"],
                ]}
              />
              <ColorField
                id="frameColor"
                label="外框颜色"
                value={config.frameColor}
                onChange={(frameColor) => update({ frameColor })}
              />
              <div className="field">
                <Label htmlFor="frameText">底部标语</Label>
                <Input
                  id="frameText"
                  placeholder="扫一扫了解更多"
                  maxLength={30}
                  value={config.frameText}
                  onChange={(e) => update({ frameText: e.target.value })}
                />
                <p className="field-help">最多 30 个字，会一起保存到图片中</p>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="templates">
          <AccordionTrigger>精选模板</AccordionTrigger>
          <AccordionContent data-vaul-no-drag>
            <div className="template-grid">
              {TEMPLATES.map((t) => (
                <Template
                  key={t.id}
                  template={t}
                  selected={Object.entries(templateStyle(t)).every(
                    ([key, value]) => config[key] === value,
                  )}
                  onClick={() => {
                    uploadVersion.current++;
                    applyTemplate(t);
                  }}
                />
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="colors">
          <AccordionTrigger>配色方案</AccordionTrigger>
          <AccordionContent data-vaul-no-drag>
            <div className="field-stack">
              <ColorField
                id="fgColor"
                label="码点颜色"
                value={config.fg}
                onChange={(fg) => update({ fg })}
              />
              <ColorField
                id="bgColor"
                label="背景颜色"
                value={config.bg}
                onChange={(bg) => update({ bg })}
              />
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="gradient">使用渐变</Label>
                <Switch
                  id="gradient"
                  checked={config.useGradient}
                  onCheckedChange={(useGradient) => update({ useGradient })}
                />
              </div>
              {config.useGradient && (
                <ColorField
                  id="gradientColor"
                  label="渐变结束颜色"
                  value={config.gradientColor2}
                  onChange={(gradientColor2) => update({ gradientColor2 })}
                />
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="dots">
          <AccordionTrigger>码点样式</AccordionTrigger>
          <AccordionContent data-vaul-no-drag>
            <Choices
              label="码点形状"
              value={config.pattern}
              onChange={(pattern) => update({ pattern })}
              options={[
                ["square", "方块"],
                ["dots", "圆点"],
                ["rounded", "圆角"],
                ["extra-rounded", "大圆点"],
                ["classy", "经典"],
                ["classy-rounded", "经典圆角"],
                ["classy-dots", "经典圆点"],
              ]}
            />
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="finders">
          <AccordionTrigger>定位框样式</AccordionTrigger>
          <AccordionContent data-vaul-no-drag>
            <div className="field-stack">
              <Choices
                label="外框"
                value={config.outerCorner}
                onChange={(outerCorner) => update({ outerCorner })}
                options={[
                  ["square", "方形"],
                  ["rounded", "圆角"],
                  ["circle", "圆形"],
                  ["diamond", "菱形"],
                  ["octagon", "八边形"],
                  ["squircle", "柔角"],
                ]}
              />
              <Choices
                label="内点"
                value={config.innerCorner}
                onChange={(innerCorner) => update({ innerCorner })}
                options={[
                  ["square", "方形"],
                  ["dot", "圆点"],
                  ["rounded", "圆角"],
                  ["star", "星形"],
                  ["diamond", "菱形"],
                  ["cross", "十字"],
                ]}
              />
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>
  );
}
export function Range({ label, value, min, max, unit = "", onChange }) {
  return (
    <div className="field">
      <div className="flex items-center justify-between gap-3">
        <Label>{label}</Label>
        <span className="text-xs tabular-nums text-muted-foreground">
          {value}
          {unit}
        </span>
      </div>
      <Slider
        aria-label={label}
        min={min}
        max={max}
        step={1}
        value={[value]}
        onValueChange={([next]) => onChange(next)}
      />
    </div>
  );
}
