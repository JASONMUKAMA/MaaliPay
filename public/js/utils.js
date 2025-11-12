// Utility Functions
function showResponse(elementId, data, success) {
    const element = document.getElementById(elementId);
    if (!element) {
        console.error('Response element not found:', elementId);
        return;
    }
    element.textContent = JSON.stringify(data, null, 2);
    element.className = `response-area ${success ? 'success' : 'error'}`;
    element.style.display = 'block';
    
    // Scroll to response
    element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function formatCurrency(amount, currency = 'UGX') {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency
    }).format(amount);
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString();
}

function formatStatus(status) {
    const statusMap = {
        'PENDING': { text: 'Pending', class: 'warning' },
        'SUCCEEDED': { text: 'Success', class: 'success' },
        'FAILED': { text: 'Failed', class: 'error' },
        'EXPIRED': { text: 'Expired', class: 'warning' },
        'QUEUED': { text: 'Queued', class: 'info' }
    };
    return statusMap[status] || { text: status, class: 'info' };
}

// Make functions globally available
window.showResponse = showResponse;
window.formatCurrency = formatCurrency;
window.formatDate = formatDate;
window.formatStatus = formatStatus;


