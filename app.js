// ============================================
// SUPABASE CONFIGURATION
// ============================================
const SUPABASE_URL = 'https://htlhgwgptgtdbehhdlfe.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0bGhnd2dwdGd0ZGJlaGhkbGZlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxMzM0MjQsImV4cCI6MjA5MDcwOTQyNH0.IOfhN_OXpzawsNPpFjM4Xa392rpXRjkLnSOp8eLqcFU';

// Initialize Supabase client
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ============================================
// GLOBAL STATE
// ============================================
let currentTenantId = null;
let woItemCounter = 1;

// ============================================
// CORE FUNCTIONS
// ============================================

// Add Work Order Item in UI
function addWOItem() {
    woItemCounter++;
    const container = document.getElementById('woItemsContainer');
    const newItem = document.createElement('div');
    newItem.className = 'wo-item';
    newItem.innerHTML = `
        <div class="item-header">
            <span>Item #${woItemCounter}</span>
            <button type="button" class="btn-remove" onclick="removeItem(this)">✕</button>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Vendor/Customer</label>
                <input type="text" class="vendorName" placeholder="Nama vendor">
            </div>
            <div class="form-group">
                <label>Jenis Truck</label>
                <input type="text" class="truckType" placeholder="Contoh: Fuso">
            </div>
            <div class="form-group">
                <label>Origin</label>
                <input type="text" class="origin" placeholder="Kota asal">
            </div>
            <div class="form-group">
                <label>Destination</label>
                <input type="text" class="destination" placeholder="Kota tujuan">
            </div>
            <div class="form-group">
                <label>Quantity *</label>
                <input type="number" class="qty" required min="1" value="1">
            </div>
            <div class="form-group">
                <label>Harga Deal (Rp)</label>
                <input type="number" class="priceDeal" placeholder="0">
            </div>
        </div>
    `;
    container.appendChild(newItem);
}

function removeItem(btn) {
    btn.closest('.wo-item').remove();
}

// Create Work Order
document.getElementById('woForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!currentTenantId) {
        alert('Pilih tenant/perusahaan terlebih dahulu!');
        return;
    }
    
    const customerName = document.getElementById('customerName').value;
    const executionDate = document.getElementById('executionDate').value;
    const moduleSbu = document.getElementById('moduleSbu').value;
    const notes = document.getElementById('notes').value;
    
    // Collect items
    const items = [];
    document.querySelectorAll('.wo-item').forEach((itemEl, idx) => {
        items.push({
            vendor_name: itemEl.querySelector('.vendorName')?.value || '',
            truck_type: itemEl.querySelector('.truckType')?.value || '',
            origin: itemEl.querySelector('.origin')?.value || '',
            destination: itemEl.querySelector('.destination')?.value || '',
            qty: parseInt(itemEl.querySelector('.qty')?.value) || 1,
            price_deal: parseInt(itemEl.querySelector('.priceDeal')?.value) || 0
        });
    });
    
    if (items.length === 0) {
        alert('Minimal 1 item!');
        return;
    }
    
    console.log('Creating WO with items:', items);
    
    // Insert to Supabase
    const { data: wo, error: woError } = await supabase
        .from('work_orders')
        .insert({
            perusahaan_id: currentTenantId,
            customer_name: customerName,
            execution_date: executionDate,
            module_sbu: moduleSbu,
            notes: notes,
            status: 'draft'
        })
        .select()
        .single();
    
    if (woError) {
        console.error('WO Error:', woError);
        alert('Gagal membuat Work Order: ' + woError.message);
        return;
    }
    
    console.log('WO created:', wo);
    
    // Insert items
    for (const item of items) {
        const { error: itemError } = await supabase
            .from('work_order_items')
            .insert({
                work_order_id: wo.id,
                vendor_name: item.vendor_name,
                truck_type: item.truck_type,
                origin: item.origin,
                destination: item.destination,
                qty: item.qty,
                price_deal: item.price_deal,
                revenue: item.qty * item.price_deal
            });
        
        if (itemError) {
            console.error('Item Error:', itemError);
        }
    }
    
    alert('Work Order berhasil dibuat!');
    e.target.reset();
    
    // Reset form and reload
    document.getElementById('customerName').value = '';
    document.getElementById('notes').value = '';
    document.getElementById('moduleSbu').value = 'trucking';
    
    // Reset items container to just 1 item
    const container = document.getElementById('woItemsContainer');
    container.innerHTML = `
        <div class="wo-item">
            <div class="item-header">
                <span>Item #1</span>
                <button type="button" class="btn-remove" onclick="removeItem(this)">✕</button>
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>Vendor/Customer</label>
                    <input type="text" class="vendorName" placeholder="Nama vendor">
                </div>
                <div class="form-group">
                    <label>Jenis Truck</label>
                    <input type="text" class="truckType" placeholder="Contoh: Fuso">
                </div>
                <div class="form-group">
                    <label>Origin</label>
                    <input type="text" class="origin" placeholder="Kota asal">
                </div>
                <div class="form-group">
                    <label>Destination</label>
                    <input type="text" class="destination" placeholder="Kota tujuan">
                </div>
                <div class="form-group">
                    <label>Quantity *</label>
                    <input type="number" class="qty" required min="1" value="1">
                </div>
                <div class="form-group">
                    <label>Harga Deal (Rp)</label>
                    <input type="number" class="priceDeal" placeholder="0">
                </div>
            </div>
        </div>
    `;
    woItemCounter = 1;
    
    loadWorkOrders();
    loadJobOrders();
});

// Load Work Orders
async function loadWorkOrders() {
    if (!currentTenantId) {
        const container = document.getElementById('woList');
        if (container) container.innerHTML = '<p class="empty-state">Pilih tenant terlebih dahulu</p>';
        return;
    }
    
    console.log('Loading WO for tenant:', currentTenantId);
    
    const { data: wos, error } = await supabase
        .from('work_orders')
        .select(`
            *,
            work_order_items (*)
        `)
        .eq('perusahaan_id', currentTenantId)
        .order('created_at', { ascending: false });
    
    const container = document.getElementById('woList');
    if (error) {
        console.error('Load WO Error:', error);
        container.innerHTML = `<p class="empty-state">Error: ${error.message}</p>`;
        return;
    }
    
    if (!wos || wos.length === 0) {
        container.innerHTML = '<p class="empty-state">Belum ada work order.</p>';
        return;
    }
    
    container.innerHTML = wos.map(wo => `
        <div class="wo-card">
            <h3>WO-${wo.id.slice(0,8)} | ${wo.customer_name || '-'}</h3>
            <p>📅 ${wo.execution_date || '-'} | 📦 ${wo.module_sbu || '-'}</p>
            <p>📝 ${wo.notes || '-'}</p>
            <p>Status: <span class="status-badge status-${wo.status}">${wo.status}</span></p>
            <small>Items: ${wo.work_order_items?.length || 0}</small>
        </div>
    `).join('');
}

// Load Job Orders
async function loadJobOrders() {
    if (!currentTenantId) {
        const container = document.getElementById('joList');
        if (container) container.innerHTML = '<p class="empty-state">Pilih tenant terlebih dahulu</p>';
        return;
    }
    
    console.log('Loading JO for tenant:', currentTenantId);
    
    const { data: jos, error } = await supabase
        .from('job_orders')
        .select(`
            *,
            work_order_items (
                work_order_id,
                origin,
                destination
            )
        `)
        .eq('perusahaan_id', currentTenantId)
        .order('created_at', { ascending: false })
        .limit(20);
    
    const container = document.getElementById('joList');
    if (error) {
        console.error('Load JO Error:', error);
        container.innerHTML = `<p class="empty-state">Error: ${error.message}</p>`;
        return;
    }
    
    if (!jos || jos.length === 0) {
        container.innerHTML = '<p class="empty-state">Belum ada job order.</p>';
        return;
    }
    
    container.innerHTML = jos.map(jo => {
        const origin = jo.work_order_items?.origin || '-';
        const destination = jo.work_order_items?.destination || '-';
        const driverLink = jo.driver_token ? 
            `<a href="driver.html?token=${jo.driver_token}" class="driver-link" target="_blank">
                🔗 Link Driver
            </a>` : 
            `<span class="driver-link" style="background:#e2e8f0; color:#64748b;">⏳ Menunggu assign</span>`;
        
        const waLink = jo.driver_phone ? 
            `<a href="https://wa.me/${jo.driver_phone.replace(/[^0-9]/g, '')}" class="driver-link whatsapp-link" target="_blank">
                📱 WA Driver
            </a>` : '';
        
        return `
            <div class="jo-card">
                <h3>JO-${jo.sequence_no || jo.id.slice(0,8)}</h3>
                <p>📍 ${origin} → ${destination}</p>
                <p>Status: <span class="status-badge status-${jo.status || 'draft'}">${jo.status || 'draft'}</span></p>
                <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 0.5rem;">
                    ${driverLink}
                    ${waLink}
                </div>
            </div>
        `;
    }).join('');
}

// Load Tenants
async function loadTenants() {
    console.log('Loading tenants...');
    
    const { data: tenants, error } = await supabase
        .from('profil_perusahaan')
        .select('id, nama');
    
    const select = document.getElementById('tenantSelect');
    if (error) {
        console.error('Tenant Error:', error);
        select.innerHTML = `<option value="">Error: ${error.message}</option>`;
        return;
    }
    
    if (!tenants || tenants.length === 0) {
        select.innerHTML = '<option value="">Belum ada tenant. Jalankan SQL schema dulu!</option>';
        return;
    }
    
    console.log('Tenants loaded:', tenants);
    select.innerHTML = '<option value="">Pilih Perusahaan...</option>' + 
        tenants.map(t => `<option value="${t.id}">${t.nama}</option>`).join('');
}

// Tenant change handler
document.getElementById('tenantSelect')?.addEventListener('change', (e) => {
    currentTenantId = e.target.value;
    console.log('Tenant changed to:', currentTenantId);
    if (currentTenantId) {
        loadWorkOrders();
        loadJobOrders();
    } else {
        document.getElementById('woList').innerHTML = '<p class="empty-state">Pilih tenant terlebih dahulu</p>';
        document.getElementById('joList').innerHTML = '<p class="empty-state">Pilih tenant terlebih dahulu</p>';
    }
});

// ============================================
// INITIALIZATION
// ============================================
async function init() {
    console.log('App initializing...');
    await loadTenants();
    
    // Set today's date as default
    const today = new Date().toISOString().split('T')[0];
    const dateInput = document.getElementById('executionDate');
    if (dateInput) dateInput.value = today;
    
    console.log('App ready');
}

// Make functions global for inline handlers
window.addWOItem = addWOItem;
window.removeItem = removeItem;

// Start the app
init();