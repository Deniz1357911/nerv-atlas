function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[character]));
}

function safeImageUrl(value) {
    const url = String(value ?? '');
    return /^(assets\/|data:image\/(?:gif|jpe?g|png|webp);base64,)/i.test(url) ? url : '';
}

function encodeImageUrl(value) {
    return encodeURIComponent(safeImageUrl(value)).replace(/'/g, '%27');
}

async function checkExistingSession(expectedRole) {
    try {
        const res = await fetch('/api/session', { cache: 'no-store' });
        if (!res.ok) return false;
        const sessionInfo = await res.json();
        return Boolean(sessionInfo.authenticated && sessionInfo.role === expectedRole);
    } catch (error) {
        return false;
    }
}

async function logoutSession() {
    try {
        await fetch('/api/logout', { method: 'POST' });
    } catch (error) {
        // Oturum temizliği sunucuya erişilemese bile istemci tarafında tamamlanır.
    }
    localStorage.removeItem('eva_logged_in');
    localStorage.removeItem('eva_user_role');
    window.location.reload();
}

function setConnectionStatus(elementId, isOnline, label) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.classList.toggle('is-offline', !isOnline);
    el.textContent = label || (isOnline ? 'BAĞLI' : 'BAĞLANTI KESİLDİ');
}

function openLightbox(encodedImgSrc) {
    const dialog = document.getElementById('lightbox');
    const img = document.getElementById('lightbox-img');
    if (!dialog || !img) return;
    const decoded = decodeURIComponent(encodedImgSrc);
    if (!safeImageUrl(decoded)) return;
    img.src = decoded;
    if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
    } else {
        dialog.setAttribute('open', '');
    }
}

function closeLightbox() {
    const dialog = document.getElementById('lightbox');
    if (!dialog) return;
    if (typeof dialog.close === 'function') {
        if (dialog.open) dialog.close();
    } else {
        dialog.removeAttribute('open');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const dialog = document.getElementById('lightbox');
    if (dialog) {
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) {
                closeLightbox();
            }
        });
    }
});

function showToast(message, options = {}) {
    let region = document.getElementById('toast-region');
    if (!region) {
        region = document.createElement('div');
        region.id = 'toast-region';
        region.className = 'toast-region';
        region.setAttribute('aria-live', 'polite');
        document.body.appendChild(region);
    }

    const bar = document.createElement('div');
    bar.className = 'toast-bar';
    if (options.type === 'error') bar.classList.add('is-error');
    if (options.type === 'success') bar.classList.add('is-success');

    const textSpan = document.createElement('span');
    textSpan.textContent = message;
    bar.appendChild(textSpan);

    let timerId = null;
    const removeToast = () => {
        if (timerId) clearTimeout(timerId);
        if (bar.parentNode) bar.parentNode.removeChild(bar);
    };

    if (options.undoLabel && typeof options.onUndo === 'function') {
        const undoBtn = document.createElement('button');
        undoBtn.type = 'button';
        undoBtn.className = 'btn btn-sm';
        undoBtn.textContent = options.undoLabel;
        undoBtn.addEventListener('click', async () => {
            removeToast();
            await options.onUndo();
        });
        bar.appendChild(undoBtn);
    }

    region.appendChild(bar);
    const duration = typeof options.durationMs === 'number'
        ? options.durationMs
        : (options.undoLabel ? 8000 : 3500);
    timerId = setTimeout(removeToast, duration);
}
