// ─── Auth Guard ───────────────────────────────────────────
const sessionRaw  = localStorage.getItem('expense_session');
if (!sessionRaw) {
  window.location.href = 'login.html';
}
const currentUser = JSON.parse(sessionRaw);

// ─── State ────────────────────────────────────────────────
let transactions = JSON.parse(localStorage.getItem('expense_data_' + currentUser.email) || '[]');
let monthlyLimit = parseFloat(localStorage.getItem('expense_limit_' + currentUser.email) || '10000');
let currentType  = 'expense';

const CAT_COLORS = {
  Food:          '#e07b39',
  Transport:     '#3b82f6',
  Shopping:      '#ec4899',
  Health:        '#10b981',
  Entertainment: '#8b5cf6',
  Bills:         '#f59e0b',
  Salary:        '#1a9e6e',
  Other:         '#94a3b8',
};

// ─── Init ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Set date
  document.getElementById('date').valueAsDate = new Date();

  // Current date display
  document.getElementById('current-date').textContent = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });

  // User chip
  const firstName = currentUser.name.split(' ')[0];
  document.getElementById('user-greeting').textContent = `Hi, ${firstName} 👋`;
  document.getElementById('user-avatar').textContent   = firstName.charAt(0).toUpperCase();

  // Limit input
  document.getElementById('limit-input').value = monthlyLimit;

  render();
});

// ─── Logout ───────────────────────────────────────────────
function doLogout() {
  localStorage.removeItem('expense_session');
  window.location.href = 'login.html';
}

// ─── Save ─────────────────────────────────────────────────
function save() {
  localStorage.setItem('expense_data_' + currentUser.email, JSON.stringify(transactions));
}

// ─── Monthly Limit ────────────────────────────────────────
function saveLimit() {
  const val = parseFloat(document.getElementById('limit-input').value);
  if (!val || val <= 0) { showMsg('Enter a valid limit.'); return; }
  monthlyLimit = val;
  localStorage.setItem('expense_limit_' + currentUser.email, monthlyLimit);
  render();
  showMsg(`✓ Limit set to ₹${monthlyLimit.toLocaleString('en-IN')}`, true);
}

// ─── Type Toggle ──────────────────────────────────────────
function setType(type) {
  currentType = type;
  document.getElementById('btn-expense').classList.toggle('active', type === 'expense');
  document.getElementById('btn-income').classList.toggle('active',  type === 'income');
}

// ─── Add Transaction ──────────────────────────────────────
function addTransaction() {
  const desc     = document.getElementById('desc').value.trim();
  const amount   = parseFloat(document.getElementById('amount').value);
  const category = document.getElementById('category').value;
  const date     = document.getElementById('date').value;

  if (!desc)                  { showMsg('Please enter a description.'); return; }
  if (!amount || amount <= 0) { showMsg('Please enter a valid amount.'); return; }
  if (!date)                  { showMsg('Please select a date.'); return; }

  // Monthly Limit Check
  if (currentType === 'expense') {
    const currentMonthTotal = transactions
      .filter(t => t.type === 'expense' && t.date.startsWith(date.slice(0, 7)))
      .reduce((s, t) => s + t.amount, 0);

    if (currentMonthTotal + amount > monthlyLimit) {
      showMsg(`⚠️ Monthly limit of ₹${monthlyLimit.toLocaleString('en-IN')} exceeded!`);
      return;
    }
  }

  const tx = { id: Date.now(), desc, amount, category, date, type: currentType };
  transactions.unshift(tx);
  save();
  render();

  document.getElementById('desc').value = '';
  document.getElementById('amount').value = '';
  document.getElementById('date').valueAsDate = new Date();
  showMsg('✓ Transaction added!', true);
}

function showMsg(text, success = false) {
  const msg = document.getElementById('form-msg');
  msg.textContent = text;
  msg.style.color = success ? 'var(--income)' : 'var(--expense)';
  setTimeout(() => { msg.textContent = ''; }, 2500);
}

// ─── Delete ───────────────────────────────────────────────
function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  save();
  render();
}

// ─── Clear All ────────────────────────────────────────────
function clearAll() {
  if (transactions.length === 0) return;
  if (confirm('Delete all transactions? This cannot be undone.')) {
    transactions = [];
    save();
    render();
  }
}

// ─── Render ───────────────────────────────────────────────
function render() {
  renderSummary();
  renderLimitBar();
  renderCategoryChart();
  renderHistory();
}

function renderSummary() {
  const income  = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = income - expense;

  document.getElementById('total-income').textContent  = fmt(income);
  document.getElementById('total-expense').textContent = fmt(expense);
  document.getElementById('net-balance').textContent   = fmt(balance);
  document.getElementById('net-balance').style.color   =
    balance >= 0 ? 'var(--income)' : 'var(--expense)';
}

function renderLimitBar() {
  const thisMonth = new Date().toISOString().slice(0, 7);
  const spent = transactions
    .filter(t => t.type === 'expense' && t.date.startsWith(thisMonth))
    .reduce((s, t) => s + t.amount, 0);

  const pct       = Math.min((spent / monthlyLimit) * 100, 100);
  const remaining = monthlyLimit - spent;
  const over      = spent > monthlyLimit;

  document.getElementById('limit-spent').textContent = fmt(spent);
  document.getElementById('limit-total').textContent = fmt(monthlyLimit);
  const remEl = document.getElementById('limit-remain');
  remEl.textContent = over
    ? `⚠️ Over by ${fmt(Math.abs(remaining))}`
    : `${fmt(remaining)} remaining`;
  remEl.style.color = over ? 'var(--expense)' : 'var(--income)';

  const bar = document.getElementById('limit-bar-fill');
  bar.style.width      = pct + '%';
  bar.style.background =
    pct >= 100 ? 'var(--expense)' :
    pct >= 75  ? 'var(--accent2)' :
                 'var(--income)';
}

function renderCategoryChart() {
  const expenses  = transactions.filter(t => t.type === 'expense');
  const totalExp  = expenses.reduce((s, t) => s + t.amount, 0);
  const byCategory = {};
  expenses.forEach(t => { byCategory[t.category] = (byCategory[t.category] || 0) + t.amount; });
  const sorted = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const container = document.getElementById('category-bars');

  if (sorted.length === 0) {
    container.innerHTML = '<div class="empty-state"><span>📊</span>No expense data yet</div>';
    return;
  }

  container.innerHTML = sorted.map(([cat, amt]) => {
    const pct   = totalExp > 0 ? (amt / totalExp) * 100 : 0;
    const color = CAT_COLORS[cat] || '#94a3b8';
    return `
      <div class="cat-row">
        <div class="cat-row-label">
          <span>${cat}</span>
          <span>${fmt(amt)} (${pct.toFixed(1)}%)</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${pct}%;background:${color}"></div>
        </div>
      </div>`;
  }).join('');
}

function renderHistory() {
  const typeFilter = document.getElementById('filter-type').value;
  const catFilter  = document.getElementById('filter-cat').value;

  const filtered = transactions.filter(t => {
    if (typeFilter !== 'all' && t.type !== typeFilter) return false;
    if (catFilter  !== 'all' && t.category !== catFilter) return false;
    return true;
  });

  const list = document.getElementById('transaction-list');

  if (filtered.length === 0) {
    list.innerHTML = `<div class="empty-state"><span>🧾</span>No transactions found</div>`;
    return;
  }

  list.innerHTML = filtered.map(t => `
    <div class="tx-item">
      <div class="tx-left">
        <div class="tx-dot ${t.type}"></div>
        <div class="tx-info">
          <div class="tx-desc">${escHtml(t.desc)}</div>
          <div class="tx-meta">${t.category} · ${fmtDate(t.date)}</div>
        </div>
      </div>
      <div class="tx-right">
        <div class="tx-amount ${t.type}">
          ${t.type === 'income' ? '+' : '-'}${fmt(t.amount)}
        </div>
        <button class="tx-delete" onclick="deleteTransaction(${t.id})">✕</button>
      </div>
    </div>`).join('');
}

// ─── Helpers ──────────────────────────────────────────────
function fmt(n) {
  return '₹' + Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(d) {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function escHtml(str) {
  return str.replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
