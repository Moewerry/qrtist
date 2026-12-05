import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG, TEMPLATES, encodeData, normalizeConfig, renderSVG, qrPreviewSource } from '../../src/lib/qr.js';
import { decodeConfigHash, encodeConfigHash } from '../../js/core/hash.js';

function parseSVG(svg) {
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
  expect(document.querySelector('parsererror')).toBeNull();
  return document;
}

describe('React QR adapter', () => {
  it('uses high error correction even for small preset logos', () => {
    const create = vi.spyOn(window.QRCodeLib, 'create');
    try {
      renderSVG({ ...DEFAULT_CONFIG, logoPreset: 'heart', logoSize: 18, logoMargin: 4 });
      expect(create).toHaveBeenLastCalledWith('https://example.com', { errorCorrectionLevel: 'H' });
      renderSVG(DEFAULT_CONFIG);
      expect(create).toHaveBeenLastCalledWith('https://example.com', { errorCorrectionLevel: 'M' });
    } finally {
      create.mockRestore();
    }
  });

  it('renders high-DPI previews without changing export size, layout or decorations', () => {
    const svg = renderSVG({ ...DEFAULT_CONFIG, size: 300, frame: 'double', frameText: '扫码', logoPreset: 'heart' });
    const exported = parseSVG(svg);
    const preview = parseSVG(decodeURIComponent(qrPreviewSource(svg).split(',').slice(1).join(',')));
    expect(exported.documentElement.getAttribute('width')).toBe('340');
    expect(exported.documentElement.getAttribute('height')).toBe('384');
    expect(preview.documentElement.getAttribute('height')).toBe('1600');
    expect(preview.documentElement.getAttribute('viewBox')).toBe(exported.documentElement.getAttribute('viewBox'));
    expect(preview.querySelector('image').outerHTML).toBe(exported.querySelector('image').outerHTML);
    expect(preview.querySelector('text').textContent).toBe('扫码');
  });

  it('keeps every preset gradient endpoint legible against its background', () => {
    const luminance = (hex) => {
      const [r,g,b] = hex.slice(1).match(/../g).map(c => parseInt(c,16)/255).map(c => c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4);
      return r*.2126 + g*.7152 + b*.0722;
    };
    for (const template of TEMPLATES) {
      const bg = luminance(template.bg);
      for (const color of [template.fg, template.grad2].filter(Boolean)) {
        const fg = luminance(color);
        expect((Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05), template.id).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('uses substantial circular dots and smooth curves in exported dot styles', () => {
    const count = window.QRCodeLib.create('https://example.com', { errorCorrectionLevel: 'M' }).modules.size;
    const moduleSize = 300/(count+4);
    for (const pattern of ['dots','classy-dots']) {
      const svg = parseSVG(renderSVG({ ...DEFAULT_CONFIG, pattern }));
      expect(svg.documentElement.getAttribute('shape-rendering')).toBe('geometricPrecision');
      expect(Number(svg.querySelector('g > circle').getAttribute('r'))).toBeGreaterThanOrEqual(moduleSize*.35);
    }
  });

  it('accepts existing share hashes and JSON logo aliases without losing design or Chinese fields', () => {
    const logo = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>');
    const legacy = {
      type: 'text', values: { textInput: '手机端分享：你好，世界！' },
      fg: '#4F46E5', bg: '#ffffff', pattern: 'rounded',
      outerCorner: 'squircle', innerCorner: 'star',
      useGradient: true, gradientColor2: '#06b6d4', size: 600,
      logoSize: '25', logoMargin: '0', logoPreset: 'custom',
      logoColor: '#000000', logo,
      frame: 'double', frameColor: '#4f46e5', frameText: '扫码查看详情',
    };
    const imported = normalizeConfig(decodeConfigHash('settings=' + encodeConfigHash(legacy)));
    expect(encodeData(imported)).toBe(legacy.values.textInput);
    expect(imported).toMatchObject({
      fg: '#4f46e5', size: 600, logoSize: 25, logoMargin: 0,
      logoDataUrl: logo, logoPreset: 'custom', pattern: 'rounded',
      outerCorner: 'squircle', innerCorner: 'star', frame: 'double',
      frameText: '扫码查看详情', useGradient: true,
    });
    expect(normalizeConfig(JSON.parse(JSON.stringify(imported)))).toEqual(imported);
  });

  it('constrains malformed imported options while keeping only fields for the selected type', () => {
    const imported = normalizeConfig({
      type: 'wifi', values: { wifiSsid: '测试网络', wifiSecurity: 'invalid', unknownField: '<script>' },
      fg: 'red; background:url(example)', bg: '#abc', size: '999999',
      logoSize: -5, logoMargin: -3, logoPreset: '__proto__',
      pattern: 'not-a-pattern', outerCorner: 'not-a-corner', frame: 'unknown',
      useGradient: 'false', frameText: 'x'.repeat(100),
    });
    expect(imported.values).toEqual({ wifiSsid: '测试网络', wifiPassword: '12345678', wifiSecurity: 'WPA' });
    expect(imported).toMatchObject({
      fg: '#000000', bg: '#aabbcc', size: 1000, logoSize: 10, logoMargin: 0,
      logoPreset: 'none', pattern: 'square', outerCorner: 'square', frame: 'none', useGradient: false,
    });
    expect(imported.frameText).toHaveLength(30);
    expect(normalizeConfig({ type: '__proto__' }).type).toBe('url');
    expect(normalizeConfig(null)).toEqual(DEFAULT_CONFIG);
  });

  it('rejects remote and active custom logos from imported configuration', () => {
    const activeSVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script></svg>');
    for (const logoDataUrl of ['https://example.com/logo.png', 'javascript:alert(1)', activeSVG]) {
      const imported = normalizeConfig({ logoPreset: 'custom', logoDataUrl });
      expect(imported.logoDataUrl).toBeNull();
      expect(imported.logoPreset).toBe('none');
    }
  });

  it('retains an uploaded logo while disabled so it can be selected again without another upload', () => {
    const logo = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="#4f46e5"/></svg>');
    const uploaded = normalizeConfig({ ...DEFAULT_CONFIG, logoPreset: 'custom', logoDataUrl: logo });
    const disabled = normalizeConfig({ ...uploaded, logoPreset: 'none' });
    expect(disabled.logoDataUrl).toBe(logo);
    expect(parseSVG(renderSVG(disabled)).querySelector('image')).toBeNull();

    const preset = normalizeConfig({ ...disabled, logoPreset: 'heart' });
    expect(preset.logoDataUrl).toBe(logo);
    const restored = normalizeConfig({ ...preset, logoPreset: 'custom' });
    expect(restored.logoPreset).toBe('custom');
    expect(parseSVG(renderSVG(restored)).querySelector('image').getAttribute('href')).toBe(logo);
  });

  it('renders complete SVG decorations without requiring legacy form elements', () => {
    const document = parseSVG(renderSVG({
      ...DEFAULT_CONFIG, useGradient: true, gradientColor2: '#06b6d4',
      logoPreset: 'heart', logoColor: '#e11d48',
      frame: 'double', frameColor: '#4f46e5', frameText: '扫码 <&> 查看',
    }));
    expect(document.documentElement.getAttribute('width')).toBe('340');
    expect(document.documentElement.getAttribute('height')).toBe('384');
    expect(document.querySelectorAll('linearGradient stop')).toHaveLength(2);
    expect(document.querySelector('image').getAttribute('href')).toMatch(/^data:image\/svg\+xml/);
    expect(document.querySelector('text').textContent).toBe('扫码 <&> 查看');
    expect(document.querySelector('script')).toBeNull();
  });

  it('preserves zero logo margin in the actual exported image backing rectangle', () => {
    const document = parseSVG(renderSVG({ ...DEFAULT_CONFIG, logoPreset: 'heart', logoMargin: 0 }));
    const image = document.querySelector('image');
    const backing = image.previousElementSibling;
    expect(backing.tagName).toBe('rect');
    expect(backing.getAttribute('width')).toBe(image.getAttribute('width'));
    expect(backing.getAttribute('height')).toBe(image.getAttribute('height'));
    expect(backing.getAttribute('x')).toBe(image.getAttribute('x'));
    expect(backing.getAttribute('y')).toBe(image.getAttribute('y'));
  });

  it('reports empty and oversized input instead of returning a stale or missing preview', () => {
    expect(() => renderSVG({ type: 'crypto', values: { cryptoAddress: '' } })).toThrow('请先填写');
    expect(() => renderSVG(DEFAULT_CONFIG, '   ')).toThrow('请先填写');
    expect(() => renderSVG(DEFAULT_CONFIG, '你'.repeat(1000))).toThrow('内容过长');
    expect(() => renderSVG({ type: 'text', values: { textInput: 'x'.repeat(3000) } })).toThrow('内容过长');
  });
});
