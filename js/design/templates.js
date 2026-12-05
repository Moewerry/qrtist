import { drawModule } from './renderer.js';
import { drawFinderOuter, drawFinderInner } from './finder.js';

export const TEMPLATES = [
    { id: 'classic-black', name: '经典极简', fg: '#0f172a', bg: '#ffffff', dots: 'square', outer: 'square', inner: 'square', frame: 'none', frameColor: '#0f172a', mood: '干净利落，百搭永不过时' },
    { id: 'aurora-indigo', name: '极光靛蓝', fg: '#4f46e5', grad2: '#0e7490', bg: '#ffffff', dots: 'rounded', outer: 'squircle', inner: 'dot', frame: 'rounded-rect', frameColor: '#4f46e5', mood: '清透科技感，一眼就高级' },
    { id: 'wechat-fresh', name: '微信清绿', fg: '#15803d', grad2: '#166534', bg: '#f0fdf4', dots: 'rounded', outer: 'rounded', inner: 'dot', frame: 'rounded-rect', frameColor: '#15803d', logo: 'chat-bubble', mood: '微信扫码超亲切，加好友必备' },
    { id: 'berry-red', name: '莓果暖红', fg: '#be123c', grad2: '#c2410c', bg: '#fff1f2', dots: 'dots', outer: 'rounded', inner: 'dot', frame: 'none', frameColor: '#be123c', logo: 'heart', mood: '明快吸睛，种草海报绝配' },
    { id: 'sunset-amber', name: '落日橘橙', fg: '#c2410c', grad2: '#be185d', bg: '#fffbeb', dots: 'extra-rounded', outer: 'squircle', inner: 'rounded', frame: 'rounded-rect', frameColor: '#c2410c', mood: '温暖治愈，把好心情装进码里' },
    { id: 'matcha-green', name: '抹茶青翠', fg: '#15803d', bg: '#f7fee7', dots: 'classy-rounded', outer: 'rounded', inner: 'rounded', frame: 'simple', frameColor: '#15803d', mood: '清新自然，像一杯春日抹茶' },
    { id: 'sakura-pink', name: '樱花恋粉', fg: '#be185d', grad2: '#9d174d', bg: '#fdf2f8', dots: 'rounded', outer: 'rounded', inner: 'dot', frame: 'none', frameColor: '#be185d', mood: '温柔浪漫，送礼卡片好选择' },
    { id: 'gold-luxury', name: '黑金商务', fg: '#1c1917', bg: '#fefce8', dots: 'classy', outer: 'rounded', inner: 'rounded', frame: 'double', frameColor: '#b45309', mood: '沉稳大气，名片与邀请函首选' },
    { id: 'ocean-breeze', name: '海盐冰蓝', fg: '#0369a1', grad2: '#1d4ed8', bg: '#f0f9ff', dots: 'rounded', outer: 'rounded', inner: 'dot', frame: 'rounded-rect', frameColor: '#0369a1', mood: '清爽透亮，夏日海风扑面而来' },
    { id: 'lavender-dream', name: '薰衣草紫', fg: '#6d28d9', grad2: '#a21caf', bg: '#faf5ff', dots: 'rounded', outer: 'squircle', inner: 'dot', frame: 'none', frameColor: '#6d28d9', logo: 'sparkles-icon', mood: '灵动优雅，自带创意光环' },
    { id: 'corporate-blue', name: '商务深蓝', fg: '#1d4ed8', bg: '#ffffff', dots: 'rounded', outer: 'rounded', inner: 'dot', frame: 'simple', frameColor: '#1d4ed8', mood: '专业可靠，PPT 与文档通用' },
    { id: 'minimal-gray', name: '高级冷灰', fg: '#334155', bg: '#f8fafc', dots: 'classy-rounded', outer: 'rounded', inner: 'rounded', frame: 'none', frameColor: '#334155', mood: '克制耐看，极简主义最爱' },
];

export function renderTemplates(deps) {
    const grid = (deps && deps.grid) ? deps.grid : document.getElementById('templateGrid');
    if (!grid) return;
    grid.innerHTML = TEMPLATES.map(t => `
    <button class="template-btn flex flex-col items-center gap-1.5 p-2.5 text-xs transition-all" data-template="${t.id}" title="${t.name}：${t.mood || ''}">
        <canvas class="template-preview-canvas" width="56" height="56" data-template-id="${t.id}"></canvas>
        <span class="font-semibold truncate w-full text-center">${t.name}</span>
    </button>`).join('');
    if (!grid.__qrtistTemplateClickHandler) {
        grid.__qrtistTemplateClickHandler = (e) => {
            const btn = e.target.closest('.template-btn');
            if (!btn) return;
            const t = TEMPLATES.find(x => x.id === btn.getAttribute('data-template'));
            if (t && deps && deps.onApply) deps.onApply(t);
        };
        grid.addEventListener('click', grid.__qrtistTemplateClickHandler);
    }
    if ((!deps || !deps.grid) && !deps.disablePreviews) {
        requestAnimationFrame(() => renderTemplatePreviews());
    }
}

function renderTemplatePreviews() {
    TEMPLATES.forEach(t => {
        const canvas = document.querySelector(`canvas[data-template-id="${t.id}"]`);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const sz = 56;
        const qrSize = 52;
        const qrData = 'https://example.com';
        let qr;
        try {
            qr = window.QRCodeLib.create(qrData, { errorCorrectionLevel: 'L' });
        } catch (e) { return; }

        const numModules = qr.modules.size;
        const m = 2;
        const mSize = qrSize / (numModules + m * 2);

        ctx.fillStyle = t.bg;
        ctx.fillRect(0, 0, sz, sz);
        if (t.grad2) {
            const g = ctx.createLinearGradient(0, 0, sz, sz);
            g.addColorStop(0, t.fg);
            g.addColorStop(1, t.grad2);
            ctx.fillStyle = g;
        } else {
            ctx.fillStyle = t.fg;
        }

        for (let row = 0; row < numModules; row++) {
            for (let col = 0; col < numModules; col++) {
                if (row < 7 && col < 7) continue;
                if (row < 7 && col >= numModules - 7) continue;
                if (row >= numModules - 7 && col < 7) continue;
                if (qr.modules.data[row * numModules + col]) {
                    const x = (col + m) * mSize + 2;
                    const y = (row + m) * mSize + 2;
                    drawModule(ctx, t.dots, x, y, mSize);
                }
            }
        }

        const finderSz = mSize * 7;
        const offsets = [[0, 0], [numModules - 7, 0], [0, numModules - 7]];
        offsets.forEach(([r, c]) => {
            const px = (c + m) * mSize + 2;
            const py = (r + m) * mSize + 2;
            const cx = px + finderSz / 2;
            const cy = py + finderSz / 2;
            ctx.fillStyle = t.fg;
            drawFinderOuter(ctx, 0, t.outer, finderSz);
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillStyle = 'rgba(0,0,0,1)';
            drawFinderOuter(ctx, mSize, t.outer, finderSz);
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = t.fg;
            drawFinderInner(ctx, t.inner, cx, cy, mSize * 3);
        });
    });
}
