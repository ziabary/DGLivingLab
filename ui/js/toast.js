// Simple toast utility used across stages
export function showToast(message, { type = 'error', duration = 2500 } = {}) {
    // Ensure container exists
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.style.position = 'fixed';
        container.style.top = '50px';
        container.style.left = '50%';
        container.style.transform = 'translateX(-50%)';
        container.style.zIndex = '3000';
        container.style.display = 'flex';
        container.style.flexDirection = 'column';
        container.style.gap = '8px';
        document.body.appendChild(container);
    }

    const el = document.createElement('div');
    el.textContent = message;
    el.style.padding = '0.8rem 1.2rem';
    el.style.borderRadius = '10px';
    el.style.fontWeight = '800';
    el.style.fontSize = '1.2rem';   
    el.style.color = '#fff';
    el.style.boxShadow = '0 8px 16px rgba(0,0,0,0.3)';
    el.style.backdropFilter = 'blur(6px)';
    el.style.maxWidth = '80vw';
    el.style.textAlign = 'center';
    if (type === 'success') {
        el.style.background = 'linear-gradient(45deg,#4CAF50,#45a049)';
    } else if (type === 'warning') {
        el.style.background = 'linear-gradient(45deg,#ff9800,#f57c00)';
    } else {
        el.style.background = 'linear-gradient(45deg,#ff4444,#cc0000)';
    }

    container.appendChild(el);

    setTimeout(() => {
        el.remove();
        if (!container.childElementCount) {
            container.remove();
        }
    }, duration);
}

export default showToast;


