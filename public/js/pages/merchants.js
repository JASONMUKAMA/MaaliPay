// Merchants Management Page (Admin Only)
async function loadMerchants() {
    if (!window.adminAuth || !window.adminAuth.isAuthenticated()) {
        window.toast?.warning('Admin access required');
        return;
    }

    try {
        const result = await window.api.getAdminMerchants({ limit: 100 });
        const merchantsList = document.getElementById('merchantsList');
        
        if (!merchantsList) return;

        if (result.data && result.data.merchants && result.data.merchants.length > 0) {
            merchantsList.innerHTML = result.data.merchants.map(merchant => {
                const baseUrl = window.config?.getBaseUrl() || '';
                const photoUrl = merchant.business_photo 
                    ? (merchant.business_photo.startsWith('http') ? merchant.business_photo : `${baseUrl}${merchant.business_photo}`)
                    : null;
                
                const tokenStatusRaw = (merchant.token_status || 'pending');
                const tokenStatus = tokenStatusRaw.toLowerCase();
                const tokenLabel = tokenStatusRaw.charAt(0).toUpperCase() + tokenStatusRaw.slice(1);
                const statusClass = tokenStatus === 'approved'
                    ? 'connected'
                    : tokenStatus === 'revoked'
                        ? 'disconnected'
                        : 'warning';
                const requestedAt = merchant.token_requested_at
                    ? new Date(merchant.token_requested_at).toLocaleString()
                    : null;
                const approvedAt = merchant.token_approved_at
                    ? new Date(merchant.token_approved_at).toLocaleString()
                    : null;

                return `
                <div class="merchant-item">
                    <div class="merchant-photo-section">
                        ${photoUrl 
                            ? `<img src="${photoUrl}" alt="${merchant.name}" class="merchant-photo" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'100\' height=\'100\'%3E%3Crect fill=\'%23ddd\' width=\'100\' height=\'100\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\' fill=\'%23999\' font-size=\'14\'%3ENo Photo%3C/text%3E%3C/svg%3E'">`
                            : `<div class="merchant-photo-placeholder">
                                <span>📷</span>
                                <small>No Photo</small>
                               </div>`
                        }
                        <div class="merchant-photo-actions">
                            <input type="file" id="photoUpload_${merchant.id}" accept="image/*" style="display: none;" onchange="uploadMerchantPhoto('${merchant.id}', this.files[0])">
                            <button class="btn btn-sm btn-secondary" onclick="document.getElementById('photoUpload_${merchant.id}').click()">Upload Photo</button>
                            ${photoUrl ? `<button class="btn btn-sm btn-danger" onclick="deleteMerchantPhoto('${merchant.id}')">Remove</button>` : ''}
                        </div>
                    </div>
                    <div class="merchant-info">
                        <h4>${merchant.name}</h4>
                        <p><strong>ID:</strong> ${merchant.id}</p>
                        <p><strong>Email:</strong> ${merchant.contact_email}</p>
                        <p><strong>Status:</strong> <span class="status-badge ${merchant.status === 'active' ? 'connected' : 'disconnected'}">${merchant.status}</span></p>
                        <p><strong>Token Status:</strong> <span class="status-badge ${statusClass}">${tokenLabel}</span></p>
                        <p><strong>Last Request:</strong> ${requestedAt || '—'}</p>
                        <p><strong>Approved By:</strong> ${merchant.token_approved_by || '—'}</p>
                        <p><strong>Approved At:</strong> ${approvedAt || '—'}</p>
                        <p><strong>Created:</strong> ${new Date(merchant.created_at).toLocaleDateString()}</p>
                    </div>
                    <div class="merchant-actions">
                        ${merchant.status === 'active' 
                            ? `<button class="btn btn-warning" onclick="suspendMerchant('${merchant.id}')">Suspend</button>`
                            : `<button class="btn btn-success" onclick="activateMerchant('${merchant.id}')">Activate</button>`
                        }
                        ${merchant.token_status === 'approved'
                            ? `<button class="btn btn-danger" onclick="revokeMerchantToken('${merchant.id}')">Revoke Token Access</button>`
                            : `<button class="btn btn-success" onclick="approveMerchantToken('${merchant.id}')">Approve Token Access</button>`
                        }
                    </div>
                </div>
            `;
            }).join('');
        } else {
            merchantsList.innerHTML = '<p>No merchants found.</p>';
        }
    } catch (error) {
        window.toast?.error(`Failed to load merchants: ${error.message}`);
    }
}

async function createMerchant() {
    if (!window.adminAuth || !window.adminAuth.isAuthenticated()) {
        window.toast?.warning('Admin access required');
        return;
    }

    const name = document.getElementById('newMerchantName')?.value;
    const email = document.getElementById('newMerchantEmail')?.value;

    if (!name || !email) {
        window.toast?.warning('Please provide merchant name and email');
        return;
    }

    try {
        const result = await window.api.createAdminMerchant({
            name,
            contact_email: email,
            initial_status: 'active'
        });

        if (result.data && result.data.secret_key) {
            window.toast?.success(`Merchant created! Secret key: ${result.data.secret_key}`, 5000);
            window.showResponse?.('newMerchantResponse', result.data, 'success');
        }

        // Clear form and reload
        document.getElementById('newMerchantName').value = '';
        document.getElementById('newMerchantEmail').value = '';
        loadMerchants();
    } catch (error) {
        window.toast?.error(`Failed to create merchant: ${error.message}`);
    }
}

async function suspendMerchant(merchantId) {
    const confirmed = await window.toast?.confirm('Are you sure you want to suspend this merchant?', 'Confirm Suspension');
    if (!confirmed) return;
    
    try {
        await window.api.updateAdminMerchant(merchantId, { status: 'suspended' });
        window.toast?.success('Merchant suspended');
        loadMerchants();
    } catch (error) {
        window.toast?.error(`Failed to suspend merchant: ${error.message}`);
    }
}

async function activateMerchant(merchantId) {
    try {
        await window.api.updateAdminMerchant(merchantId, { status: 'active' });
        window.toast?.success('Merchant activated');
        loadMerchants();
    } catch (error) {
        window.toast?.error(`Failed to activate merchant: ${error.message}`);
    }
}

async function uploadMerchantPhoto(merchantId, file) {
    if (!file) {
        window.toast?.warning('Please select an image file');
        return;
    }

    // Validate file type
    if (!file.type.startsWith('image/')) {
        window.toast?.error('Please select an image file (jpg, png, gif, webp)');
        return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
        window.toast?.error('Image size must be less than 5MB');
        return;
    }

    try {
        window.toast?.info('Uploading photo...');
        const result = await window.api.uploadMerchantPhoto(merchantId, file);
        window.toast?.success('Business photo uploaded successfully!');
        loadMerchants(); // Reload to show new photo
    } catch (error) {
        const errorMessage = error.data?.message || error.message || 'Failed to upload photo';
        window.toast?.error(errorMessage);
    }
}

async function deleteMerchantPhoto(merchantId) {
    const confirmed = await window.toast?.confirm('Are you sure you want to remove this business photo?', 'Confirm Deletion');
    if (!confirmed) return;

    try {
        window.toast?.info('Removing photo...');
        await window.api.deleteMerchantPhoto(merchantId);
        window.toast?.success('Business photo removed successfully!');
        loadMerchants(); // Reload to update display
    } catch (error) {
        const errorMessage = error.data?.message || error.message || 'Failed to remove photo';
        window.toast?.error(errorMessage);
    }
}

async function approveMerchantToken(merchantId) {
    try {
        await window.api.approveMerchantToken(merchantId);
        window.toast?.success('Token access approved');
        loadMerchants();
    } catch (error) {
        const errorMessage = error.data?.message || error.message || 'Failed to approve token';
        window.toast?.error(errorMessage);
    }
}

async function revokeMerchantToken(merchantId) {
    const confirmed = await window.toast?.confirm('Revoke this merchant’s token access?', 'Confirm Revocation');
    if (!confirmed) return;

    try {
        await window.api.revokeMerchantToken(merchantId);
        window.toast?.info('Token access revoked');
        loadMerchants();
    } catch (error) {
        const errorMessage = error.data?.message || error.message || 'Failed to revoke token';
        window.toast?.error(errorMessage);
    }
}

// Export functions
window.loadMerchants = loadMerchants;
window.createMerchant = createMerchant;
window.suspendMerchant = suspendMerchant;
window.activateMerchant = activateMerchant;
window.uploadMerchantPhoto = uploadMerchantPhoto;
window.deleteMerchantPhoto = deleteMerchantPhoto;
window.approveMerchantToken = approveMerchantToken;
window.revokeMerchantToken = revokeMerchantToken;

