// Session Timeout Manager
class SessionTimeoutManager {
    constructor() {
        this.timeoutDuration = 15 * 60 * 1000; // 15 minutes default
        this.warningDuration = 2 * 60 * 1000; // Show warning 2 minutes before timeout
        this.inactivityTimer = null;
        this.warningTimer = null;
        this.lastActivity = Date.now();
        this.isWarningShown = false;
        
        this.init();
    }

    init() {
        // Load saved timeout configuration (can be customized)
        const savedTimeout = localStorage.getItem('maalipay_session_timeout');
        if (savedTimeout) {
            this.timeoutDuration = parseInt(savedTimeout, 10);
        }

        // Start tracking inactivity
        this.startTracking();
        
        // Reset timer on activity
        this.resetTimer();
    }

    setTimeoutDuration(minutes) {
        this.timeoutDuration = minutes * 60 * 1000;
        localStorage.setItem('maalipay_session_timeout', this.timeoutDuration.toString());
        this.resetTimer();
    }

    startTracking() {
        // Track user activity events
        const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
        
        events.forEach(event => {
            document.addEventListener(event, () => {
                this.resetTimer();
            }, { passive: true });
        });

        // Track when tab becomes visible (user switches back to tab)
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                this.resetTimer();
            }
        });

        // Track page focus
        window.addEventListener('focus', () => {
            this.resetTimer();
        });
    }

    resetTimer() {
        // Clear existing timers
        this.clearTimers();
        
        // Update last activity time
        this.lastActivity = Date.now();
        
        // Hide warning if shown
        if (this.isWarningShown) {
            this.hideWarning();
        }

        // Check if user is authenticated
        const isAuthenticated = (window.adminAuth && window.adminAuth.isAuthenticated()) || 
                                (window.auth && window.auth.isAuthenticated());

        if (!isAuthenticated) {
            // Not authenticated, don't set timer
            return;
        }

        // Set warning timer (show warning before timeout)
        const warningTime = this.timeoutDuration - this.warningDuration;
        this.warningTimer = setTimeout(() => {
            this.showWarning();
        }, warningTime);

        // Set inactivity timer (auto logout)
        this.inactivityTimer = setTimeout(() => {
            this.handleTimeout();
        }, this.timeoutDuration);
    }

    clearTimers() {
        if (this.inactivityTimer) {
            clearTimeout(this.inactivityTimer);
            this.inactivityTimer = null;
        }
        if (this.warningTimer) {
            clearTimeout(this.warningTimer);
            this.warningTimer = null;
        }
    }

    showWarning() {
        if (this.isWarningShown) return;
        
        this.isWarningShown = true;
        
        const remainingMinutes = Math.ceil(this.warningDuration / 60000);
        
        // Show warning toast
        window.toast?.warning(
            `Your session will expire in ${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''} due to inactivity. Click "Stay Signed In" to continue.`,
            0 // Don't auto-dismiss
        );

        // Create a "Stay Signed In" button in the warning
        const warningCard = this.createWarningCard(remainingMinutes);
        document.body.appendChild(warningCard);
    }

    createWarningCard(minutes) {
        const card = document.createElement('div');
        card.id = 'sessionTimeoutWarning';
        card.className = 'session-timeout-warning';
        
        card.innerHTML = `
            <div class="session-warning-content">
                <div class="session-warning-icon">⏱️</div>
                <div class="session-warning-text">
                    <h3>Session Timeout Warning</h3>
                    <p>Your session will expire in <strong>${minutes} minute${minutes > 1 ? 's' : ''}</strong> due to inactivity.</p>
                    <p>Click "Stay Signed In" to continue your session.</p>
                </div>
                <div class="session-warning-actions">
                    <button class="btn btn-primary" id="staySignedInBtn">Stay Signed In</button>
                    <button class="btn btn-secondary" id="logoutNowBtn">Logout Now</button>
                </div>
            </div>
        `;

        // Add event listeners
        const staySignedInBtn = card.querySelector('#staySignedInBtn');
        const logoutNowBtn = card.querySelector('#logoutNowBtn');

        staySignedInBtn.addEventListener('click', () => {
            this.resetTimer();
        });

        logoutNowBtn.addEventListener('click', () => {
            this.handleTimeout(true); // Immediate logout
        });

        return card;
    }

    hideWarning() {
        this.isWarningShown = false;
        
        const warningCard = document.getElementById('sessionTimeoutWarning');
        if (warningCard) {
            warningCard.remove();
        }
    }

    handleTimeout(immediate = false) {
        this.clearTimers();
        this.hideWarning();

        const isAdmin = window.adminAuth && window.adminAuth.isAuthenticated();
        const isMerchant = window.auth && window.auth.isAuthenticated();

        if (isAdmin || isMerchant) {
            // Show logout message
            const logoutMessage = immediate 
                ? 'You have been logged out.' 
                : 'Your session has expired due to inactivity.';

            window.toast?.info(logoutMessage, 5000);

            // Logout admin
            if (isAdmin) {
                window.adminAuth?.logout();
            }

            // Logout merchant
            if (isMerchant) {
                window.auth?.clearToken();
                if (window.roleManager) {
                    window.roleManager.forceLogout();
                    setTimeout(() => {
                        window.roleManager.updateUI();
                    }, 100);
                }
            }

            // Update UI to show login page
            if (window.roleManager) {
                setTimeout(() => {
                    window.roleManager.updateUI();
                }, 500);
            }
        }
    }

    // Get remaining time in seconds
    getRemainingTime() {
        const elapsed = Date.now() - this.lastActivity;
        const remaining = this.timeoutDuration - elapsed;
        return Math.max(0, Math.floor(remaining / 1000));
    }

    // Destroy the timeout manager
    destroy() {
        this.clearTimers();
        this.hideWarning();
    }
}

const sessionTimeout = new SessionTimeoutManager();

// Export for use in other modules
window.sessionTimeout = sessionTimeout;

