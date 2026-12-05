import { st } from '../core/state.js';
import { frameBtns } from '../core/dom.js';

function setActive(btn, active) {
    btn.classList.toggle('selected', active);
}

export function updateShapeSelection() {
    document.querySelectorAll('.shape-btn').forEach(btn => {
        setActive(btn, btn.getAttribute('data-pattern') === st.currentPattern);
    });
}

export function updateCornerSelection() {
    document.querySelectorAll('#outerCornerGrid .corner-btn').forEach(btn => {
        setActive(btn, btn.getAttribute('data-outer') === st.currentOuterCorner);
    });
    document.querySelectorAll('#innerCornerGrid .corner-btn').forEach(btn => {
        setActive(btn, btn.getAttribute('data-inner') === st.currentInnerCorner);
    });
}

export function updateFrameSelection() {
    frameBtns.forEach(btn => {
        setActive(btn, btn.getAttribute('data-frame') === st.selectedFrame);
    });
}

export function updateLogoSelection() {
    document.querySelectorAll('.logo-btn').forEach(btn => {
        const active = btn.getAttribute('data-logo') === st.currentLogoPreset;
        btn.classList.toggle('selected', active);
    });
}
