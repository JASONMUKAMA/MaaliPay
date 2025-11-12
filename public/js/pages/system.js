// System Health Page (Admin Only)
async function loadSystemHealth() {
    if (!window.adminAuth || !window.adminAuth.isAuthenticated()) {
        window.toast?.warning('Admin access required');
        return;
    }

    try {
        const health = await window.api.getAdminSystemHealth();
        const config = await window.api.getAdminSystemConfig();

        const healthEl = document.getElementById('systemHealth');
        const configEl = document.getElementById('systemConfig');

        if (healthEl && health.data) {
            healthEl.innerHTML = `
                <div class="system-stat">
                    <strong>Database:</strong> 
                    <span class="status-badge ${health.data.database === 'ok' ? 'connected' : 'disconnected'}">${health.data.database}</span>
                </div>
                <div class="system-stat">
                    <strong>Redis:</strong> 
                    <span class="status-badge ${health.data.redis === 'ok' ? 'connected' : 'disconnected'}">${health.data.redis || 'N/A'}</span>
                </div>
                <div class="system-stat">
                    <strong>Uptime:</strong> ${Math.floor(health.data.uptime / 60)} minutes
                </div>
                <div class="system-stat">
                    <strong>Timestamp:</strong> ${new Date(health.data.timestamp).toLocaleString()}
                </div>
            `;
        }

        if (configEl && config.data) {
            configEl.innerHTML = `
                <div class="system-stat">
                    <strong>Sandbox Mode:</strong> ${config.data.sandbox_mode ? '✅ Enabled' : '❌ Disabled'}
                </div>
                <div class="system-stat">
                    <strong>Environment:</strong> ${config.data.environment}
                </div>
                <div class="system-stat">
                    <strong>Version:</strong> ${config.data.version}
                </div>
                <div class="system-stat">
                    <strong>Providers Configured:</strong>
                    <ul style="margin-top: 10px;">
                        ${Object.entries(config.data.providers).map(([name, configured]) => 
                            `<li>${name}: ${configured ? '✅' : '❌'}</li>`
                        ).join('')}
                    </ul>
                </div>
            `;
        }
    } catch (error) {
        window.toast?.error(`Failed to load system info: ${error.message}`);
    }
}

window.loadSystemHealth = loadSystemHealth;


