// Invoices Page Logic
async function createInvoice() {
    let invoiceNo = document.getElementById('invoiceNo').value.trim();
    
    // Auto-generate invoice number if empty
    if (!invoiceNo) {
        invoiceNo = `INV-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
        document.getElementById('invoiceNo').value = invoiceNo;
        window.toast?.info(`Auto-generated invoice number: ${invoiceNo}`);
    }
    
    const invoiceData = {
        merchant_id: window.config?.getClientId(),
        invoice_no: invoiceNo,
        amount: parseFloat(document.getElementById('invoiceAmount').value),
        currency: document.getElementById('invoiceCurrency').value,
        recipient: {
            name: document.getElementById('recipientName').value,
            mobile_number: document.getElementById('recipientMobile').value,
            email: document.getElementById('recipientEmail').value
        },
        due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    };

    if (!invoiceData.amount) {
        window.toast?.error('Please enter an amount');
        return;
    }

    try {
        window.toast?.info('Creating invoice...');
        const result = await window.api.createInvoice(invoiceData);
        
        window.toast?.success(`Invoice created: ${result.data.id}`);
        window.showResponse('invoiceResponse', result.data, true);
        
        // Auto-fill invoice ID for QR
        document.getElementById('invoiceIdForQr').value = result.data.id;
    } catch (error) {
        let errorMessage = error.data?.message || error.message || 'Failed to create invoice';
        
        // Handle duplicate invoice number error
        if (error.data?.code === 'ERR_DUPLICATE_INVOICE_NO' || 
            error.message?.includes('duplicate key') || 
            error.data?.error === '23505') {
            errorMessage = `Invoice number "${invoiceData.invoice_no}" already exists. Please use a different invoice number.`;
            // Auto-suggest a new invoice number
            const timestamp = Date.now();
            const newInvoiceNo = `${invoiceData.invoice_no}-${timestamp}`;
            document.getElementById('invoiceNo').value = newInvoiceNo;
            window.toast?.warning(`Invoice number auto-updated to: ${newInvoiceNo}`);
        }
        
        window.toast?.error(errorMessage);
        window.showResponse('invoiceResponse', error.data || { error: error.message }, false);
    }
}

async function getInvoiceQr() {
    const invoiceId = document.getElementById('invoiceIdForQr').value;
    if (!invoiceId) {
        window.toast?.error('Please enter an Invoice ID');
        return;
    }

    try {
        window.toast?.info('Generating QR code...');
        const result = await window.api.getInvoiceQr(invoiceId);
        
        window.toast?.success('QR code generated!');
        window.showResponse('qrResponse', result.data, true);
        
        if (result.data.qr_code) {
            const qrImageEl = document.getElementById('qrImage');
            if (qrImageEl) {
                qrImageEl.innerHTML = `<img src="${result.data.qr_code}" alt="QR Code" />`;
                qrImageEl.style.display = 'block';
            }
        }
    } catch (error) {
        window.toast?.error(error.data?.message || error.message || 'Failed to generate QR code');
        window.showResponse('qrResponse', error.data || { error: error.message }, false);
    }
}

// Export functions
window.createInvoice = createInvoice;
window.getInvoiceQr = getInvoiceQr;

