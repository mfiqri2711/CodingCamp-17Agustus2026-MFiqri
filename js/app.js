// Expense & Budget Visualizer — App Logic

// ─── Error Banner ────────────────────────────────────────────────────────────

/**
 * Appends a dismissible message to the #error-banner container.
 * Multiple messages stack vertically; each is individually dismissible.
 *
 * @param {string} message - Human-readable error text to display.
 */
function showErrorBanner(message) {
  const banner = document.getElementById('error-banner');
  if (!banner) return;

  const msgDiv = document.createElement('div');
  msgDiv.className = 'banner-message';

  const text = document.createElement('span');
  text.textContent = message;

  const dismissBtn = document.createElement('button');
  dismissBtn.className = 'btn-dismiss';
  dismissBtn.setAttribute('aria-label', 'Dismiss');
  dismissBtn.textContent = '×';
  dismissBtn.addEventListener('click', () => msgDiv.remove());

  msgDiv.appendChild(text);
  msgDiv.appendChild(dismissBtn);
  banner.appendChild(msgDiv);
}

// ─── Validation Module ───────────────────────────────────────────────────────

const VALID_CATEGORIES = ['Food', 'Transport', 'Fun'];

/**
 * Validates the transaction form inputs.
 *
 * Rules:
 *   - name:     non-empty after trim; trimmed length ≤ 100 characters
 *   - amount:   finite number; 0.01 ≤ value ≤ 999999.99; at most 2 decimal places
 *   - category: must be one of ["Food", "Transport", "Fun"]
 *
 * @param {{ name: string, amount: any, category: string }} fields
 * @returns {{ valid: boolean, errors: { name?: string, amount?: string, category?: string } }}
 */
function validateForm({ name, amount, category }) {
  const errors = {};

  // ── name ──────────────────────────────────────────────────────────────────
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (trimmedName.length === 0) {
    errors.name = 'Item name is required.';
  } else if (trimmedName.length > 100) {
    errors.name = 'Item name must be 100 characters or fewer.';
  }

  // ── amount ────────────────────────────────────────────────────────────────
  const numAmount = Number(amount);
  if (!isFinite(numAmount)) {
    errors.amount = 'Amount must be a valid number.';
  } else if (numAmount < 0.01 || numAmount > 999999.99) {
    errors.amount = 'Amount must be between 0.01 and 999,999.99.';
  } else {
    // Check for more than 2 decimal places by examining the string representation.
    const amountStr = String(amount);
    const dotIndex = amountStr.indexOf('.');
    if (dotIndex !== -1 && amountStr.length - dotIndex - 1 > 2) {
      errors.amount = 'Amount may have at most 2 decimal places.';
    }
  }

  // ── category ──────────────────────────────────────────────────────────────
  if (!VALID_CATEGORIES.includes(category)) {
    errors.category = 'Category must be Food, Transport, or Fun.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

// ─── Storage Module ───────────────────────────────────────────────────────────

const STORAGE_KEY = 'transactions';

/**
 * Serializes the transaction list to JSON and persists it to localStorage.
 * Shows a dismissible error banner if the write fails (e.g. QuotaExceededError).
 *
 * @param {Array<{id: string, name: string, amount: number, category: string}>} transactions
 */
function saveToStorage(transactions) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    if (isQuota) {
      showErrorBanner(
        'Storage limit reached. Your latest changes could not be saved.'
      );
    } else {
      showErrorBanner('An unexpected error occurred while saving your data.');
    }
  }
}

/**
 * Reads and deserializes the transaction list from localStorage.
 * Returns an empty array and shows a dismissible error banner when:
 *   - the key is absent
 *   - the stored value is not valid JSON
 *   - any entry is missing one or more required fields (id, name, amount, category)
 *
 * @returns {Array<{id: string, name: string, amount: number, category: string}>}
 */
function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    // Key not present — first visit, no error needed.
    if (raw === null) return [];

    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      showErrorBanner(
        'Saved transaction data was invalid and could not be loaded. Starting fresh.'
      );
      return [];
    }

    const REQUIRED_FIELDS = ['id', 'name', 'amount', 'category'];
    const allValid = parsed.every(
      (item) =>
        item !== null &&
        typeof item === 'object' &&
        REQUIRED_FIELDS.every((field) => Object.prototype.hasOwnProperty.call(item, field))
    );

    if (!allValid) {
      showErrorBanner(
        'Some saved transactions were missing required fields and could not be loaded. Starting fresh.'
      );
      return [];
    }

    return parsed;
  } catch (err) {
    // Covers JSON.parse errors and localStorage access errors.
    showErrorBanner(
      'Transactions could not be retrieved. Starting with an empty list.'
    );
    return [];
  }
}

// ─── State ────────────────────────────────────────────────────────────────────
// Task 5.1 — module-level state variables (Requirement 6.3)

/** @type {Array<{id: string, name: string, amount: number, category: string}>} */
let transactions = [];

/** @type {number} Active pagination page (1-indexed). */
let currentPage = 1;

/** @type {import('chart.js').Chart | null} Chart.js instance singleton. */
let chartInstance = null;

// ─── Render Module ────────────────────────────────────────────────────────────

/**
 * Pure helper — sums all transaction amounts.
 * Extracted so it can be independently tested without DOM access.
 *
 * @param {Array<{amount: number}>} txList
 * @returns {number} The arithmetic sum of all amounts.
 * Requirements: 4.2, 4.3, 4.4
 */
function computeBalance(txList) {
  return txList.reduce((sum, t) => sum + t.amount, 0);
}

/**
 * Pure helper — computes per-category totals from a transaction list.
 * Only categories with a total > 0 are included in the result.
 *
 * @param {Array<{amount: number, category: string}>} txList
 * @returns {{ [category: string]: number }} e.g. { Food: 42.50, Transport: 15.00 }
 * Requirements: 5.1, 5.6
 */
function computeCategoryTotals(txList) {
  const totals = txList.reduce((acc, t) => {
    acc[t.category] = (acc[t.category] ?? 0) + t.amount;
    return acc;
  }, {});

  // Omit categories with total <= 0
  return Object.fromEntries(
    Object.entries(totals).filter(([, total]) => total > 0)
  );
}

/**
 * Formats the running total and writes it to #balance-display.
 * Uses Intl.NumberFormat for locale-aware currency formatting (e.g. "$1,234.56").
 * Falls back to "--" if any error occurs during formatting or DOM access.
 *
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5
 */
function renderBalanceDisplay() {
  try {
    const total = computeBalance(transactions);
    const formatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(total);

    const el = document.getElementById('balance-display');
    if (el) el.textContent = formatted;
  } catch (_err) {
    const el = document.getElementById('balance-display');
    if (el) el.textContent = '--';
  }
}

// ─── Pagination Module ────────────────────────────────────────────────────────

const PAGE_SIZE = 50;

/**
 * Returns the slice of transactions for the given 1-indexed page.
 * Each page contains up to PAGE_SIZE (50) entries.
 *
 * @param {Array<{id: string, name: string, amount: number, category: string}>} txList
 * @param {number} page - 1-indexed page number
 * @returns {Array<{id: string, name: string, amount: number, category: string}>}
 * Requirements: 2.6
 */
function getPageSlice(txList, page) {
  const start = (page - 1) * PAGE_SIZE;
  return txList.slice(start, start + PAGE_SIZE);
}

/**
 * Renders Prev / Next navigation buttons and a "Page X of Y" indicator
 * into #pagination-controls. Hides the controls entirely when totalPages <= 1.
 *
 * Buttons use id="btn-prev" and id="btn-next" so bindEvents() (Task 10) can
 * wire up click handlers via event delegation.
 *
 * @param {number} totalPages
 * Requirements: 2.6
 */
function renderPaginationControls(totalPages) {
  const container = document.getElementById('pagination-controls');
  if (!container) return;

  // Clear previous controls.
  container.innerHTML = '';

  if (totalPages <= 1) {
    container.hidden = true;
    return;
  }

  container.hidden = false;

  const prevBtn = document.createElement('button');
  prevBtn.id = 'btn-prev';
  prevBtn.textContent = 'Prev';
  prevBtn.disabled = currentPage <= 1;
  prevBtn.setAttribute('aria-label', 'Previous page');

  const pageIndicator = document.createElement('span');
  pageIndicator.className = 'page-indicator';
  pageIndicator.textContent = `Page ${currentPage} of ${totalPages}`;
  pageIndicator.setAttribute('aria-live', 'polite');

  const nextBtn = document.createElement('button');
  nextBtn.id = 'btn-next';
  nextBtn.textContent = 'Next';
  nextBtn.disabled = currentPage >= totalPages;
  nextBtn.setAttribute('aria-label', 'Next page');

  container.appendChild(prevBtn);
  container.appendChild(pageIndicator);
  container.appendChild(nextBtn);
}

/**
 * Renders the current page of transactions into #transaction-list, then
 * updates the pagination controls.
 *
 * States:
 *   - Empty list:   single <li class="placeholder"> with "No transactions yet."
 *   - Normal:       one <li> per transaction on the current page
 *   - Load error:   single <li class="error-msg"> (triggered externally via flag)
 *
 * Each normal <li> contains:
 *   - .tx-name    span — item name (CSS ellipsis truncation)
 *   - .tx-amount  span — amount formatted as $x,xxx.xx
 *   - .tx-category span — category badge
 *   - .btn-delete  button — data-id=<uuid>, aria-label="Delete <name>"
 *
 * Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1
 */
function renderTransactionList() {
  const list = document.getElementById('transaction-list');
  if (!list) return;

  list.innerHTML = '';

  if (transactions.length === 0) {
    const placeholder = document.createElement('li');
    placeholder.className = 'placeholder';
    placeholder.textContent = 'No transactions yet.';
    list.appendChild(placeholder);
    renderPaginationControls(0);
    return;
  }

  const totalPages = Math.ceil(transactions.length / PAGE_SIZE);

  // Clamp currentPage to valid range (safeguard after deletions).
  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;

  const pageSlice = getPageSlice(transactions, currentPage);
  const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  for (const tx of pageSlice) {
    const li = document.createElement('li');
    li.dataset.id = tx.id;

    // Item name
    const nameSpan = document.createElement('span');
    nameSpan.className = 'tx-name';
    nameSpan.textContent = tx.name;
    nameSpan.title = tx.name; // Full name in tooltip when truncated

    // Amount
    const amountSpan = document.createElement('span');
    amountSpan.className = 'tx-amount';
    amountSpan.textContent = formatter.format(tx.amount);

    // Category badge — add a per-category CSS class for distinct colours
    const categorySpan = document.createElement('span');
    const categoryClass = `badge-${tx.category.toLowerCase()}`;
    categorySpan.className = `tx-category ${categoryClass}`;
    categorySpan.textContent = tx.category;

    // Delete button
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn-delete';
    deleteBtn.dataset.id = tx.id;
    deleteBtn.setAttribute('aria-label', `Delete ${tx.name}`);
    deleteBtn.textContent = 'Delete';

    li.appendChild(nameSpan);
    li.appendChild(amountSpan);
    li.appendChild(categorySpan);
    li.appendChild(deleteBtn);

    list.appendChild(li);
  }

  renderPaginationControls(totalPages);
}

// ─── Chart Render Module ──────────────────────────────────────────────────────

/** Consistent colours assigned to each category. */
const CATEGORY_COLORS = {
  Food: '#4CAF50',
  Transport: '#2196F3',
  Fun: '#FF9800',
};

/**
 * Renders (or updates) the Category_Chart pie chart using Chart.js 4.x.
 *
 * Behaviour:
 *   - If Chart.js did not load from CDN, shows "Chart unavailable" message
 *     and leaves all other UI elements untouched. (Requirement 7.5)
 *   - If there are no transactions with positive totals, hides the canvas
 *     and shows #chart-placeholder with "No spending data available." (Req 5.4)
 *   - Categories where (total / grandTotal * 100) rounds to 0.0% are omitted
 *     from both segments and the legend. (Requirement 5.6)
 *   - On first render: creates a new Chart instance stored in chartInstance.
 *   - On subsequent renders: mutates chartInstance.data in-place and calls
 *     chartInstance.update() — avoids canvas reuse errors. (Req 5.3)
 *   - Legend labels show "Category (XX.X%)" via a custom generateLabels
 *     callback. (Requirement 5.5)
 *
 * Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 7.4, 7.5
 */
function renderChart() {
  const canvas = document.getElementById('category-chart');
  const placeholder = document.getElementById('chart-placeholder');

  // Guard: Chart.js CDN failed to load (Requirement 7.5)
  // eslint-disable-next-line no-undef
  if (typeof Chart === 'undefined') {
    if (canvas) canvas.hidden = true;
    if (placeholder) {
      placeholder.hidden = false;
      placeholder.textContent = 'Chart unavailable — could not load charting library.';
    }
    return;
  }

  const totals = computeCategoryTotals(transactions);
  const categories = Object.keys(totals);

  // No positive-amount categories → show placeholder (Requirement 5.4)
  if (categories.length === 0) {
    if (canvas) canvas.hidden = true;
    if (placeholder) {
      placeholder.hidden = false;
      placeholder.textContent = 'No spending data available.';
    }
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }
    return;
  }

  // Compute percentages rounded to 1 decimal place (Requirement 5.2)
  const grandTotal = categories.reduce((sum, cat) => sum + totals[cat], 0);
  const rawPercentages = categories.map(
    (cat) => Math.round((totals[cat] / grandTotal) * 1000) / 10
  );

  // Omit categories that round to exactly 0.0% (Requirement 5.6)
  const filtered = categories
    .map((cat, i) => ({ cat, pct: rawPercentages[i] }))
    .filter(({ pct }) => pct > 0);

  const labels = filtered.map(({ cat }) => cat);
  const data = filtered.map(({ cat }) => totals[cat]);
  const percentages = filtered.map(({ pct }) => pct);
  const colors = labels.map((cat) => CATEGORY_COLORS[cat] || '#9E9E9E');

  // Show canvas, hide placeholder
  if (canvas) canvas.hidden = false;
  if (placeholder) placeholder.hidden = true;

  if (chartInstance) {
    // Subsequent render — mutate in-place (Requirement 5.3)
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data = data;
    chartInstance.data.datasets[0].backgroundColor = colors;
    // Store percentages on the dataset for the generateLabels callback
    chartInstance.data.datasets[0].percentages = percentages;
    chartInstance.update();
  } else {
    // First render — create the Chart instance
    const ctx = canvas.getContext('2d');
    // eslint-disable-next-line no-undef
    chartInstance = new Chart(ctx, {
      type: 'pie',
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: colors,
            percentages, // custom field used by generateLabels
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            display: true,
            labels: {
              /**
               * Custom legend label generator that appends "(XX.X%)" to each
               * category name. (Requirement 5.5)
               *
               * @param {import('chart.js').Chart} chart
               * @returns {import('chart.js').LegendItem[]}
               */
              generateLabels(chart) {
                const dataset = chart.data.datasets[0];
                return chart.data.labels.map((label, i) => {
                  const pct = dataset.percentages
                    ? dataset.percentages[i].toFixed(1)
                    : '0.0';
                  return {
                    text: `${label} (${pct}%)`,
                    fillStyle: dataset.backgroundColor[i],
                    strokeStyle: dataset.backgroundColor[i],
                    index: i,
                  };
                });
              },
            },
          },
          tooltip: {
            callbacks: {
              label(context) {
                const dataset = context.chart.data.datasets[0];
                const pct = dataset.percentages
                  ? dataset.percentages[context.dataIndex].toFixed(1)
                  : '0.0';
                return `${context.label}: ${pct}%`;
              },
            },
          },
        },
      },
    });
  }
}

// ─── Transaction Module ───────────────────────────────────────────────────────

/**
 * Adds a new transaction to the in-memory list, persists it, and re-renders
 * all affected UI components.
 *
 * @param {{ name: string, amount: number, category: string }} param0
 * Requirements: 1.4, 1.5, 2.3
 */
function addTransaction({ name, amount, category }) {
  const id = crypto.randomUUID();
  transactions.push({ id, name, amount, category });
  saveToStorage(transactions);
  currentPage = 1;
  renderTransactionList();
  renderBalanceDisplay();
  renderChart();
}

/**
 * Removes the transaction with the given id from the in-memory list and
 * storage, then re-renders all affected UI components.
 *
 * On storage failure the mutation is rolled back, an error banner is shown,
 * and NO renders are triggered so the UI stays consistent.
 *
 * @param {string} id - UUID of the transaction to remove.
 * Requirements: 3.2, 3.3, 3.4
 */
function deleteTransaction(id) {
  const deleted = transactions.find((t) => t.id === id);
  transactions = transactions.filter((t) => t.id !== id);

  try {
    saveToStorage(transactions);
  } catch (err) {
    // Rollback: restore the removed transaction and abort.
    transactions = [...transactions, deleted];
    showErrorBanner('The transaction could not be deleted. Please try again.');
    return;
  }

  currentPage = 1;
  renderTransactionList();
  renderBalanceDisplay();
  renderChart();
}

// ─── Event Binding ────────────────────────────────────────────────────────────

/**
 * Wires up all DOM event listeners for the application.
 *
 * Handles:
 *   - Form submission (#transaction-form submit):
 *       Validates inputs, displays / clears inline errors, on success calls
 *       addTransaction(), resets the form, and returns focus to #input-name.
 *   - Transaction list clicks (#transaction-list click, event delegation):
 *       Delegates to deleteTransaction() when a .btn-delete element is clicked.
 *   - Pagination controls (#pagination-controls click, event delegation):
 *       Decrements currentPage on #btn-prev, increments on #btn-next, then
 *       re-renders the transaction list.
 *
 * Requirements: 1.2, 1.3, 1.4, 3.1, 3.2, 2.6, 7.1
 */
function bindEvents() {
  // ── Form submission ────────────────────────────────────────────────────────
  const form = document.getElementById('transaction-form');
  if (form) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();

      const nameInput     = document.getElementById('input-name');
      const amountInput   = document.getElementById('input-amount');
      const categoryInput = document.getElementById('input-category');

      const name     = nameInput     ? nameInput.value     : '';
      const amount   = amountInput   ? amountInput.value   : '';
      const category = categoryInput ? categoryInput.value : '';

      const { valid, errors } = validateForm({ name, amount, category });

      // Show / hide inline error messages for each field.
      _setFieldError('error-name',     errors.name);
      _setFieldError('error-amount',   errors.amount);
      _setFieldError('error-category', errors.category);

      if (!valid) return;

      // All fields are valid — add the transaction.
      addTransaction({
        name:     name.trim(),
        amount:   parseFloat(Number(amount).toFixed(2)),
        category,
      });

      // Reset the form: clear name & amount; reset category to placeholder.
      if (nameInput)     nameInput.value     = '';
      if (amountInput)   amountInput.value   = '';
      if (categoryInput) categoryInput.value = '';

      // Return focus to the Item Name field for rapid entry.
      if (nameInput) nameInput.focus();
    });
  }

  // ── Transaction list — delete (event delegation) ───────────────────────────
  const transactionList = document.getElementById('transaction-list');
  if (transactionList) {
    transactionList.addEventListener('click', (event) => {
      const btn = event.target.closest('.btn-delete');
      if (!btn) return;
      const id = btn.dataset.id;
      if (id) deleteTransaction(id);
    });
  }

  // ── Pagination controls (event delegation) ─────────────────────────────────
  const paginationControls = document.getElementById('pagination-controls');
  if (paginationControls) {
    paginationControls.addEventListener('click', (event) => {
      const target = event.target.closest('button');
      if (!target) return;

      const totalPages = Math.ceil(transactions.length / PAGE_SIZE);

      if (target.id === 'btn-prev' && currentPage > 1) {
        currentPage -= 1;
        renderTransactionList();
      } else if (target.id === 'btn-next' && currentPage < totalPages) {
        currentPage += 1;
        renderTransactionList();
      }
    });
  }
}

/**
 * Helper — sets or clears an inline field error element.
 *
 * @param {string} elementId - The id of the <span> error container.
 * @param {string | undefined} message - Error text; falsy value clears the error.
 */
function _setFieldError(elementId, message) {
  const el = document.getElementById(elementId);
  if (!el) return;
  if (message) {
    el.textContent = message;
    el.hidden = false;
  } else {
    el.textContent = '';
    el.hidden = true;
  }
}

// ─── Init ─────────────────────────────────────────────────────────────────────

/**
 * Initialises the application:
 *   1. Loads persisted transactions from localStorage.
 *   2. Renders the initial UI (list, balance, chart).
 *   3. Binds all DOM event listeners.
 *
 * Requirements: 6.3, 6.4
 */
function init() {
  transactions = loadFromStorage();
  renderTransactionList();
  renderBalanceDisplay();
  renderChart();
  bindEvents();
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────
// Wait for the DOM to be fully parsed before running init().
// Requirements: 7.3

document.addEventListener('DOMContentLoaded', init);
