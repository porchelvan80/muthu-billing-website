const STORAGE_KEY = 'maligaix-state';

const defaultProducts = [
  { id: 1, name: 'Tomato', category: 'vegetables', price: 42, stock: 40, unit: '1kg', barcode: 'VG001' },
  { id: 2, name: 'Onion', category: 'vegetables', price: 36, stock: 35, unit: '1kg', barcode: 'VG002' },
  { id: 3, name: 'Potato', category: 'vegetables', price: 28, stock: 50, unit: '1kg', barcode: 'VG003' },
  { id: 4, name: 'Capsicum', category: 'vegetables', price: 64, stock: 15, unit: '500g', barcode: 'VG004' },
  { id: 5, name: 'Carrot', category: 'vegetables', price: 52, stock: 18, unit: '1kg', barcode: 'VG005' },
  { id: 101, name: 'Rice (Basmati)', category: 'maligai', price: 110, stock: 25, unit: '1kg', barcode: 'MG101' },
  { id: 102, name: 'Sunflower Oil', category: 'maligai', price: 135, stock: 20, unit: '1L', barcode: 'MG102' },
  { id: 103, name: 'Wheat Flour', category: 'maligai', price: 46, stock: 30, unit: '1kg', barcode: 'MG103' },
  { id: 104, name: 'Sugar', category: 'maligai', price: 48, stock: 22, unit: '1kg', barcode: 'MG104' },
  { id: 105, name: 'Tea Powder', category: 'maligai', price: 185, stock: 12, unit: '500g', barcode: 'MG105' }
];

const defaultState = {
  products: defaultProducts,
  customers: [],
  invoices: [],
  cart: [],
  user: { name: 'Guest', role: 'Guest' },
  settings: {
    store: 'Premium Maligai Hub',
    address: '123 Market Street, Chennai',
    gst: 'GSTIN0000',
    gstPercent: 5,
    defaultDiscount: 0
  }
};

let state = loadState();
let editingProductId = null;
let editingCustomerId = null;

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return structuredClone(defaultState);
  try {
    const parsed = JSON.parse(saved);
    return { ...structuredClone(defaultState), ...parsed };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function qs(id) { return document.getElementById(id); }

function init() {
  bindNav();
  bindButtons();
  renderUser();
  renderStats();
  renderProductsUI();
  renderProductTable();
  renderCart();
  renderTotals();
  renderInvoices();
  renderCustomers();
  renderReports();
  renderSettings();
  updateInvoiceLabel();
  qs('discountValue').value = state.settings.defaultDiscount;
}

function bindNav() {
  document.querySelectorAll('.nav-link').forEach(btn => {
    btn.addEventListener('click', () => showPage(btn.dataset.target, btn));
  });
  document.querySelectorAll('[data-target]').forEach(btn => {
    btn.addEventListener('click', () => showPage(btn.dataset.target));
  });
}

function showPage(pageId, navBtn) {
  document.querySelectorAll('[data-page]').forEach(p => p.classList.add('hidden'));
  const page = qs(pageId);
  if (page) page.classList.remove('hidden');
  if (navBtn) {
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    navBtn.classList.add('active');
  }
  if (pageId === 'billing') updateInvoiceLabel();
}

function bindButtons() {
  qs('darkToggle').onclick = () => renderToast('Light theme locked for premium look', 'info');
  qs('openLogin').onclick = () => openModal('loginModal');
  qs('loginSubmit').onclick = handleLogin;
  qs('addByCode').onclick = addBySearch;
  qs('productSearch').addEventListener('input', renderProductsUI);
  qs('discountType').onchange = renderTotals;
  qs('discountValue').oninput = renderTotals;
  qs('generateInvoice').onclick = generateInvoice;
  qs('clearCartBtn').onclick = () => { state.cart = []; renderCart(); renderTotals(); saveState(); };
  qs('saveDraft').onclick = () => renderToast('Draft saved locally', 'success');
  qs('newInvoice').onclick = () => { state.cart = []; renderCart(); renderTotals(); showPage('billing'); };
  qs('addProductBtn').onclick = () => openProductModal();
  qs('saveProduct').onclick = saveProductFromModal;
  qs('productFilter').addEventListener('input', renderProductTable);
  qs('categorySelect').addEventListener('change', renderProductTable);
  qs('addCustomerBtn').onclick = () => openCustomerModal();
  qs('saveCustomer').onclick = saveCustomerFromModal;
  qs('exportAll').onclick = exportInvoicesCSV;
  qs('saveSettings').onclick = saveSettings;
  qs('resetData').onclick = () => { state = structuredClone(defaultState); saveState(); init(); renderToast('Sample data restored', 'success'); };
  document.querySelectorAll('[data-close]').forEach(btn => btn.onclick = closeModals);
}

function renderUser() {
  qs('userNameLabel').textContent = state.user.name;
  qs('userRoleLabel').textContent = state.user.role;
}

function handleLogin() {
  const role = qs('loginRole').value;
  const pass = qs('loginPass').value;
  if (pass !== 'demo123') {
    renderToast('Wrong password. Use demo123', 'error');
        return;
  }
  state.user = { name: role === 'admin' ? 'Admin' : 'Staff', role };
  saveState();
  renderUser();
  closeModals();
  renderToast(`Logged in as ${role}`, 'success');
}

function renderProductsUI() {
  const list = qs('billingProductList');
  const term = qs('productSearch').value.toLowerCase();
  const filtered = state.products.filter(p =>
    p.name.toLowerCase().includes(term) || (p.barcode || '').toLowerCase().includes(term)
  );
  list.innerHTML = filtered.map(p => `
    <div class="product-row">
      <div>
        <strong>${p.name}</strong>
        <div class="meta">${p.category} • ${p.unit}</div>
            </div>
      <div>₹${p.price.toFixed(2)}</div>
      <div>
        <button class="pill-btn primary" onclick="addToCart(${p.id})">Add</button>
            </div>
        </div>
  `).join('') || '<div class="meta">No products found</div>';
}

function addBySearch() {
  const term = qs('productSearch').value.trim().toLowerCase();
  if (!term) return renderToast('Enter name or barcode', 'warning');
  const found = state.products.find(p =>
    p.name.toLowerCase() === term || (p.barcode || '').toLowerCase() === term
  );
  if (!found) return renderToast('Product not found', 'error');
  addToCart(found.id);
}

function addToCart(id) {
  const product = state.products.find(p => p.id === id);
  if (!product) return;
  const item = state.cart.find(c => c.id === id);
  if (item) item.qty += 1;
  else state.cart.push({ id, name: product.name, price: product.price, qty: 1, unit: product.unit });
  renderCart();
  renderTotals();
  saveState();
  renderToast(`${product.name} added`, 'success');
}

function updateQty(id, delta) {
  const item = state.cart.find(c => c.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) state.cart = state.cart.filter(c => c.id !== id);
  renderCart();
  renderTotals();
  saveState();
}

function renderCart() {
  const wrap = qs('cartItems');
  if (!state.cart.length) {
    wrap.innerHTML = '<div class="meta">Cart empty</div>';
    qs('billSubtotal').textContent = '₹0.00';
    qs('billGST').textContent = '₹0.00';
    qs('billTotal').textContent = '₹0.00';
        return;
    }
  wrap.innerHTML = state.cart.map(item => `
    <div class="cart-card">
      <div>
        <strong>${item.name}</strong><br>
        <span class="meta">₹${item.price.toFixed(2)} • ${item.unit}</span>
      </div>
      <div class="qty">
        <button onclick="updateQty(${item.id}, -1)">-</button>
        <span>${item.qty}</span>
        <button onclick="updateQty(${item.id}, 1)">+</button>
      </div>
                </div>
    `).join('');
}

function calculateTotals() {
  const subtotal = state.cart.reduce((s, c) => s + c.price * c.qty, 0);
  const discountValue = parseFloat(qs('discountValue').value) || 0;
  const discountType = qs('discountType').value;
  const discount = discountType === 'percent' ? subtotal * (discountValue / 100) : discountValue;
  const taxRate = Number(state.settings.gstPercent) || 0;
  const gst = Math.max(0, (subtotal - discount)) * (taxRate / 100);
  const total = subtotal - discount + gst;
  return { subtotal, discount, gst, total };
}

function renderTotals() {
  const { subtotal, discount, gst, total } = calculateTotals();
  qs('billSubtotal').textContent = `₹${subtotal.toFixed(2)}`;
  qs('billGST').textContent = `₹${gst.toFixed(2)}`;
  qs('billTotal').textContent = `₹${total.toFixed(2)}`;
  qs('gstRateLabel').textContent = state.settings.gstPercent;
}

function updateInvoiceLabel() {
  const id = 'INV-' + Date.now().toString().slice(-6);
  qs('invoiceIdLabel').textContent = id;
}

function generateInvoice() {
  if (!state.cart.length) return renderToast('Add items before billing', 'warning');
  const name = qs('custName').value.trim() || 'Walk-in';
  const phone = qs('custPhone').value.trim() || 'NA';
  const gstNo = qs('custGST').value.trim() || state.settings.gst;
  const totals = calculateTotals();
  const invoiceId = qs('invoiceIdLabel').textContent;
  const date = new Date().toLocaleString('en-IN');
  const invoice = {
    id: invoiceId,
    date,
    customer: { name, phone, gst: gstNo },
    items: structuredClone(state.cart),
    totals
  };
  state.invoices.unshift(invoice);
  upsertCustomer(name, phone, totals.total, invoiceId);
  reduceStock(invoice.items);
  state.cart = [];
  saveState();
  renderCart();
  renderTotals();
  renderInvoices();
  renderStats();
  renderReports();
  renderToast('Invoice generated', 'success');
  showInvoicePreview(invoice);
  updateInvoiceLabel();
}

function reduceStock(items) {
  items.forEach(i => {
    const p = state.products.find(p => p.id === i.id);
    if (p) p.stock = Math.max(0, p.stock - i.qty);
  });
  renderProductTable();
}

function upsertCustomer(name, phone, amount, invoiceId) {
  let cust = state.customers.find(c => c.phone === phone);
  if (!cust) {
    cust = { id: Date.now(), name, phone, total: 0, visits: 0, history: [] };
    state.customers.push(cust);
  }
  cust.total += amount;
  cust.visits += 1;
  cust.history.push({ invoiceId, amount, date: new Date().toISOString() });
  renderCustomers();
  saveState();
}

function renderInvoices() {
  const table = qs('invoiceTable');
  if (!state.invoices.length) {
    table.innerHTML = '<div class="meta">No invoices yet</div>';
    return;
  }
  table.innerHTML = `
    <div class="table-header">
      <span>No</span><span>Customer</span><span>Date</span><span>Total</span><span>Actions</span>
    </div>
    ${state.invoices.map(inv => `
      <div class="table-row">
        <span>${inv.id}</span>
        <span>${inv.customer.name}</span>
        <span>${inv.date}</span>
        <span>₹${inv.totals.total.toFixed(2)}</span>
        <div class="row-actions">
          <button class="tiny-btn invoice-view" data-id="${inv.id}">View</button>
          <button class="tiny-btn invoice-pdf" data-id="${inv.id}">PDF</button>
        </div>
      </div>
    `).join('')}
  `;
  document.querySelectorAll('.invoice-view').forEach(btn => btn.onclick = () => showInvoiceById(btn.dataset.id));
  document.querySelectorAll('.invoice-pdf').forEach(btn => btn.onclick = () => downloadPDFById(btn.dataset.id));
}

function renderProductTable() {
  const wrap = qs('productTable');
  const term = qs('productFilter').value.toLowerCase();
  const cat = qs('categorySelect').value;
  const filtered = state.products.filter(p =>
    (cat === 'all' || p.category === cat) &&
    (p.name.toLowerCase().includes(term) || (p.barcode || '').toLowerCase().includes(term))
  );
  wrap.innerHTML = `
    <div class="table-header">
      <span>Name</span><span>Category</span><span>Price</span><span>Stock</span><span>Action</span>
    </div>
    ${filtered.map(p => `
      <div class="table-row">
        <span>${p.name} <span class="meta">${p.unit}</span></span>
        <span>${p.category}</span>
        <span>₹${p.price.toFixed(2)}</span>
        <span>${p.stock} ${p.stock <=5 ? '<span class="badge low">Low</span>' : ''}</span>
        <div class="row-actions">
          <button class="tiny-btn" onclick="openProductModal(${p.id})">Edit</button>
          <button class="tiny-btn" onclick="deleteProduct(${p.id})">Del</button>
        </div>
        </div>
    `).join('')}
  `;
}

function openProductModal(id) {
  editingProductId = id || null;
  const prod = state.products.find(p => p.id === id) || {};
  qs('productModalTitle').textContent = id ? 'Edit Product' : 'New Product';
  qs('prodName').value = prod.name || '';
  qs('prodCategory').value = prod.category || 'vegetables';
  qs('prodPrice').value = prod.price || '';
  qs('prodStock').value = prod.stock || '';
  qs('prodUnit').value = prod.unit || '';
  qs('prodBarcode').value = prod.barcode || '';
  openModal('productModal');
}

function saveProductFromModal() {
  const name = qs('prodName').value.trim();
  const category = qs('prodCategory').value;
  const price = parseFloat(qs('prodPrice').value) || 0;
  const stock = parseInt(qs('prodStock').value || '0', 10);
  const unit = qs('prodUnit').value.trim() || '1pc';
  const barcode = qs('prodBarcode').value.trim();
  if (!name) return renderToast('Name required', 'error');
  if (editingProductId) {
    const p = state.products.find(p => p.id === editingProductId);
    if (p) Object.assign(p, { name, category, price, stock, unit, barcode });
  } else {
    const id = Date.now();
    state.products.push({ id, name, category, price, stock, unit, barcode });
  }
  saveState();
  renderProductsUI();
  renderProductTable();
  closeModals();
  renderToast('Product saved', 'success');
  editingProductId = null;
}

function deleteProduct(id) {
  state.products = state.products.filter(p => p.id !== id);
  saveState();
  renderProductsUI();
  renderProductTable();
  renderToast('Product deleted', 'info');
}

function openCustomerModal(id) {
  editingCustomerId = id || null;
  const c = state.customers.find(c => c.id === id) || {};
  qs('customerModalTitle').textContent = id ? 'Edit Customer' : 'New Customer';
  qs('custModalName').value = c.name || '';
  qs('custModalPhone').value = c.phone || '';
  qs('custModalEmail').value = c.email || '';
  openModal('customerModal');
}

function saveCustomerFromModal() {
  const name = qs('custModalName').value.trim();
  const phone = qs('custModalPhone').value.trim();
  const email = qs('custModalEmail').value.trim();
  if (!name || !phone) return renderToast('Name & phone required', 'error');
  if (editingCustomerId) {
    const c = state.customers.find(c => c.id === editingCustomerId);
    if (c) Object.assign(c, { name, phone, email });
    } else {
    state.customers.push({ id: Date.now(), name, phone, email, total: 0, visits: 0, history: [] });
  }
  saveState();
  renderCustomers();
  closeModals();
  renderToast('Customer saved', 'success');
  editingCustomerId = null;
}

function renderCustomers() {
  const wrap = qs('customerTable');
  if (!state.customers.length) {
    wrap.innerHTML = '<div class="meta">No customers</div>';
    return;
  }
  wrap.innerHTML = `
    <div class="table-header">
      <span>Name</span><span>Phone</span><span>Visits</span><span>Spent</span><span>Action</span>
    </div>
    ${state.customers.map(c => `
      <div class="table-row">
        <span>${c.name}</span>
        <span>${c.phone}</span>
        <span>${c.visits}</span>
        <span>₹${(c.total||0).toFixed(2)}</span>
        <div class="row-actions">
          <button class="tiny-btn" onclick="openCustomerModal(${c.id})">Edit</button>
        </div>
      </div>
    `).join('')}
  `;
  qs('statCustomers').textContent = state.customers.length;
}

function renderStats() {
  const today = new Date().toDateString();
  const todayInvoices = state.invoices.filter(inv => new Date(inv.date).toDateString() === today);
  const revenue = todayInvoices.reduce((s, i) => s + i.totals.total, 0);
  const low = state.products.filter(p => p.stock <= 5).length;
  qs('statTodayBills').textContent = todayInvoices.length;
  qs('statRevenue').textContent = `₹${revenue.toFixed(0)}`;
  qs('statLowStock').textContent = low;
  qs('statCustomers').textContent = state.customers.length;
}

function renderReports() {
  const totalRevenue = state.invoices.reduce((s, i) => s + i.totals.total, 0);
  const totalInvoices = state.invoices.length;
  const itemsSold = state.invoices.reduce((s, inv) => s + inv.items.reduce((x,y)=>x+y.qty,0),0);
  const topItem = (() => {
    const map = {};
    state.invoices.forEach(inv => inv.items.forEach(it => map[it.name] = (map[it.name]||0)+it.qty));
    const entries = Object.entries(map);
    if (!entries.length) return '-';
    entries.sort((a,b)=>b[1]-a[1]);
    return `${entries[0][0]} (${entries[0][1]})`;
  })();
  qs('reportCards').innerHTML = `
    <div class="stat-card"><div class="stat-icon info"><i class="bi bi-currency-rupee"></i></div><div><p class="label">Total Revenue</p><h3>₹${totalRevenue.toFixed(0)}</h3></div><span class="pill blue">All time</span></div>
    <div class="stat-card"><div class="stat-icon success"><i class="bi bi-receipt-cutoff"></i></div><div><p class="label">Invoices</p><h3>${totalInvoices}</h3></div><span class="pill green">Count</span></div>
    <div class="stat-card"><div class="stat-icon purple"><i class="bi bi-box-seam"></i></div><div><p class="label">Items Sold</p><h3>${itemsSold}</h3></div><span class="pill purple">Units</span></div>
    <div class="stat-card"><div class="stat-icon warning"><i class="bi bi-stars"></i></div><div><p class="label">Top Item</p><h3>${topItem}</h3></div><span class="pill yellow">Trend</span></div>
  `;
}

function renderSettings() {
  qs('settingStore').value = state.settings.store;
  qs('settingAddress').value = state.settings.address;
  qs('settingGST').value = state.settings.gst;
  qs('settingGSTPercent').value = state.settings.gstPercent;
  qs('settingDiscount').value = state.settings.defaultDiscount;
}

function saveSettings() {
  state.settings.store = qs('settingStore').value || defaultState.settings.store;
  state.settings.address = qs('settingAddress').value || defaultState.settings.address;
  state.settings.gst = qs('settingGST').value || defaultState.settings.gst;
  state.settings.gstPercent = parseFloat(qs('settingGSTPercent').value) || 0;
  state.settings.defaultDiscount = parseFloat(qs('settingDiscount').value) || 0;
  qs('discountValue').value = state.settings.defaultDiscount;
  saveState();
  renderTotals();
  renderToast('Settings saved', 'success');
}

function showInvoiceById(id) {
  const inv = state.invoices.find(i => i.id === id);
  if (inv) showInvoicePreview(inv);
}

function showInvoicePreview(inv) {
  const container = document.createElement('div');
  container.style.padding = '20px';
  container.innerHTML = `
    <h2>${state.settings.store}</h2>
    <p>${state.settings.address}</p>
    <p>GST: ${inv.customer.gst}</p>
    <hr>
    <p><strong>Invoice:</strong> ${inv.id} | ${inv.date}</p>
    <p><strong>Customer:</strong> ${inv.customer.name} (${inv.customer.phone})</p>
    <table style="width:100%; border-collapse:collapse">
      <thead><tr><th style="text-align:left">Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
      <tbody>
        ${inv.items.map(i => `<tr><td>${i.name}</td><td style="text-align:center">${i.qty}</td><td style="text-align:right">₹${i.price.toFixed(2)}</td><td style="text-align:right">₹${(i.price*i.qty).toFixed(2)}</td></tr>`).join('')}
      </tbody>
    </table>
    <p style="text-align:right"><strong>Subtotal:</strong> ₹${inv.totals.subtotal.toFixed(2)}</p>
    <p style="text-align:right"><strong>GST:</strong> ₹${inv.totals.gst.toFixed(2)}</p>
    <p style="text-align:right;font-size:18px"><strong>Grand:</strong> ₹${inv.totals.total.toFixed(2)}</strong></p>
  `;
  const win = window.open('', '_blank');
  win.document.write(container.outerHTML);
  win.document.close();
  win.print();
}

function downloadPDFById(id) {
  const inv = state.invoices.find(i => i.id === id);
  if (inv) downloadPDF(inv);
}

async function downloadPDF(inv) {
  const html = document.createElement('div');
  html.style.background = '#fff';
  html.style.padding = '16px';
  html.innerHTML = `
    <h3>${state.settings.store}</h3>
    <p>${inv.id} | ${inv.date}</p>
    <p>${inv.customer.name} (${inv.customer.phone})</p>
    <table style="width:100%; border-collapse:collapse">
      <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
      <tbody>${inv.items.map(i => `<tr><td>${i.name}</td><td>${i.qty}</td><td>₹${i.price}</td><td>₹${(i.qty*i.price).toFixed(2)}</td></tr>`).join('')}</tbody>
    </table>
    <p style="text-align:right">Grand: ₹${inv.totals.total.toFixed(2)}</p>
  `;
  document.body.appendChild(html);
  const canvas = await html2canvas(html);
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jspdf.jsPDF({ orientation: 'p', unit: 'pt', format: 'a4' });
  const width = pdf.internal.pageSize.getWidth();
  const height = canvas.height * width / canvas.width;
  pdf.addImage(imgData, 'PNG', 10, 10, width - 20, height);
  pdf.save(`${inv.id}.pdf`);
  document.body.removeChild(html);
  renderToast('PDF downloaded', 'success');
}

function exportInvoicesCSV() {
  if (!state.invoices.length) return renderToast('No invoices', 'info');
  const rows = [['Invoice','Date','Customer','Phone','Total']];
  state.invoices.forEach(i => rows.push([i.id, i.date, i.customer.name, i.customer.phone, i.totals.total]));
  const csv = rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type:'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'invoices.csv'; a.click();
  URL.revokeObjectURL(url);
  renderToast('CSV exported', 'success');
}

function openModal(id) {
  qs(id).classList.remove('hidden');
}
function closeModals() {
  document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
}

function renderToast(msg, type='info') {
  const t = qs('toast');
  const colors = { success:'#16a34a', error:'#dc2626', warning:'#f59e0b', info:'#2563eb' };
  t.style.background = colors[type] || '#0f172a';
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}

window.addToCart = addToCart;
window.updateQty = updateQty;
window.openProductModal = openProductModal;
window.deleteProduct = deleteProduct;
window.openCustomerModal = openCustomerModal;
window.showInvoicePreview = showInvoicePreview;
window.downloadPDF = downloadPDF;

document.addEventListener('DOMContentLoaded', init);

