const THEME_KEY = 'qrtist_theme';

export function getStoredTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
}

export function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    document.documentElement.classList.toggle('dark', t === 'dark');
    localStorage.setItem(THEME_KEY, t);

    const sunIcon = document.getElementById('themeIconSun');
    const moonIcon = document.getElementById('themeIconMoon');
    const themeBtn = document.getElementById('themeToggleBtn');
    if (sunIcon && moonIcon) {
        sunIcon.classList.toggle('hidden', t !== 'dark');
        moonIcon.classList.toggle('hidden', t === 'dark');
    }
    if (themeBtn) {
        const label = t === 'dark' ? '切换到浅色模式' : '切换到暗色模式';
        themeBtn.setAttribute('title', label);
        themeBtn.setAttribute('aria-label', label);
    }
}

export function initTheme() {
    applyTheme(getStoredTheme());
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
        btn.addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-theme') || 'light';
            applyTheme(current === 'dark' ? 'light' : 'dark');
        });
    }
}

export function fireCelebration(originEl) {
    if (typeof window.confetti !== 'function') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let origin = { x: 0.5, y: 0.65 };
    if (originEl && typeof originEl.getBoundingClientRect === 'function') {
        const rect = originEl.getBoundingClientRect();
        origin = {
            x: (rect.left + rect.width / 2) / window.innerWidth,
            y: (rect.top + rect.height / 2) / window.innerHeight
        };
    }
    window.confetti({
        particleCount: 38,
        spread: 62,
        startVelocity: 26,
        scalar: 0.85,
        ticks: 90,
        origin,
        colors: ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#38bdf8']
    });
}
