// Toast Notification System
class ToastManager {
    constructor() {
        this.container = null;
        this.init();
    }

    init() {
        // Create toast container if it doesn't exist
        if (!document.getElementById('toast-container')) {
            this.container = document.createElement('div');
            this.container.id = 'toast-container';
            this.container.className = 'toast-container';
            document.body.appendChild(this.container);
        } else {
            this.container = document.getElementById('toast-container');
        }
    }

    show(message, type = 'info', duration = 5000) {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icons = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };

        const titles = {
            success: 'Success',
            error: 'Error',
            warning: 'Warning',
            info: 'Info'
        };

        toast.innerHTML = `
            <span class="toast-icon">${icons[type] || icons.info}</span>
            <div class="toast-content">
                <div class="toast-title">${titles[type] || 'Notification'}</div>
                <div class="toast-message">${message}</div>
            </div>
            <span class="toast-close" onclick="this.parentElement.remove()">×</span>
        `;

        this.container.appendChild(toast);

        // Auto remove after duration
        if (duration > 0) {
            setTimeout(() => {
                this.remove(toast);
            }, duration);
        }

        return toast;
    }

    remove(toast) {
        if (toast && toast.parentElement) {
            toast.classList.add('hiding');
            setTimeout(() => {
                if (toast.parentElement) {
                    toast.parentElement.removeChild(toast);
                }
            }, 300);
        }
    }

    success(message, duration = 5000) {
        return this.show(message, 'success', duration);
    }

    error(message, duration = 5000) {
        return this.show(message, 'error', duration);
    }

    warning(message, duration = 5000) {
        return this.show(message, 'warning', duration);
    }

    info(message, duration = 5000) {
        return this.show(message, 'info', duration);
    }

    // Toast confirmation - returns a Promise that resolves with true/false
    confirm(message, title = 'Confirm Action') {
        return new Promise((resolve) => {
            const toast = document.createElement('div');
            toast.className = 'toast confirm';
            toast.style.minWidth = '350px';

            const resolveAndClose = (result) => {
                this.remove(toast);
                resolve(result);
            };

            toast.innerHTML = `
                <span class="toast-icon">⚠️</span>
                <div class="toast-content">
                    <div class="toast-title">${title}</div>
                    <div class="toast-message">${message}</div>
                </div>
                <div class="toast-actions">
                    <button class="btn btn-primary btn-sm toast-confirm-yes">Yes</button>
                    <button class="btn btn-secondary btn-sm toast-confirm-no">No</button>
                </div>
            `;

            // Add event listeners
            const yesBtn = toast.querySelector('.toast-confirm-yes');
            const noBtn = toast.querySelector('.toast-confirm-no');
            
            yesBtn.addEventListener('click', () => resolveAndClose(true));
            noBtn.addEventListener('click', () => resolveAndClose(false));

            this.container.appendChild(toast);
        });
    }
}

// Initialize toast manager
const toast = new ToastManager();

// Export for use in other modules
window.toast = toast;

