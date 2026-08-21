# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a zero-dependency, client-side single-page application (SPA) built with plain HTML, CSS, and Vanilla JavaScript. It allows users to record personal expenses by category, inspect a running total balance, and visualize spending distribution through an interactive pie chart — all without a server, build step, or JavaScript framework.

All state lives in the browser's `localStorage` under the key `"transactions"`. The entire application is delivered as three files:

```
index.html          — markup and CDN script tag
css/styles.css      — all styling and responsive breakpoints
js/app.js           — all application logic
```

Chart.js 4.x is loaded from the jsDelivr CDN and is the only external dependency. The app remains fully functional (minus the chart) if the CDN load fails.

---

## Architecture

The application follows a **unidirectional data-flow** pattern without a framework:

```
User Interaction
      │
      ▼
 Event Handler (js/app.js)
      │  validates / mutates
      ▼
 State (in-memory array: transactions[])
      │  persisted synchronously
      ▼
 Storage Layer (localStorage "transactions")
      │  read on init
      ▼
 Render Functions (pure: state → DOM)
      │  update targeted components only
      ▼
 DOM (Transaction_List, Balance_Display, Category_Chart)
```

**Key architectural decisions:**

1. **Single source of truth** — the in-memory `transactions[]` array is the canonical state. The DOM and localStorage are derived from it.
2. **Targeted re-renders** — each UI component has a dedicated render function. Only affected components are re-rendered after a mutation, keeping interactions within the 100 ms budget.
3. **No virtual DOM / diffing** — for ≤1000 transactions in a paginated list, direct DOM manipulation is fast enough and avoids framework overhead.
4. **Chart.js instance managed as a module-level singleton** — the chart is updated in-place by mutating `chart.data` and calling `chart.update()` rather than destroy/recreate on every change, which avoids canvas reuse errors and provides smooth animations.

### Module Layout (js/app.js)

```
js/app.js
├── Constants & Configuration
├── State
│   └── transactions[]   (in-memory array)
│   └── currentPage      (pagination state)
├── Storage Module
│   ├── loadFromStorage()
│   └── saveToStorage()
├── Validation Module
│   └── validateForm()
├── Transaction Module
│   ├── addTransaction()
│   └── deleteTransaction()
├── Render Module
│   ├── renderTransactionList()
│   ├── renderBalanceDisplay()
│   └── renderChart()
├── Pagination Module
│   ├── getPageSlice()
│   └── renderPaginationControls()
├── Event Binding
│   └── bindEvents()
└── Init
    └── init()
```

---

## Components and Interfaces

### 1. Input_Form

**HTML element:** `<form id="transaction-form">`

Fields:
- `#input-name` — `<input type="text" maxlength="100">` — Item Name
- `#input-amount` — `<input type="number" min="0.01" max="999999.99" step="0.01">` — Amount
- `#input-category` — `<select>` with options Food, Transport, Fun — Category
- `#btn-add` — `<button type="submit">` — Add transaction

Inline error containers (one per field, hidden by default):
- `#error-name`, `#error-amount`, `#error-category`

**Validation rules (Validator):**
| Field | Rule |
|---|---|
| Item Name | Non-empty after trim; ≤ 100 characters |
| Amount | Must be a finite number; 0.01 ≤ value ≤ 999,999.99; up to 2 decimal places |
| Category | Must be one of `["Food", "Transport", "Fun"]` |

On validation failure: show inline error messages; do NOT submit. On success: call `addTransaction()`, then reset form fields (name, amount cleared; category reset to placeholder).

### 2. Transaction_List

**HTML element:** `<ul id="transaction-list">` inside a fixed-height scrollable container `<div id="transaction-list-container">`.

Each entry is an `<li>` with:
- Item name (truncated to 100 chars with CSS `text-overflow: ellipsis`)
- Amount formatted as `$x,xxx.xx`
- Category badge
- Delete button: `<button class="btn-delete" data-id="<uuid>">`

**Pagination (>1000 transactions):**
- Display 50 entries per page
- Navigation controls: `<div id="pagination-controls">` with Prev / Next buttons and a `Page X of Y` indicator
- Current page tracked in `currentPage` state variable
- On add/delete, `currentPage` is reset to 1

**Special states:**
- Empty list: render a `<li class="placeholder">` with "No transactions yet."
- Load error: render a `<li class="error-msg">` with "Transactions could not be retrieved."

### 3. Balance_Display

**HTML element:** `<div id="balance-display">` fixed in the page header.

Shows: `$0.00` formatted via `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })`.

Sum is calculated as a reduce over all transactions (all amounts, positive or negative). Re-rendered atomically with each add/delete. On rendering error: shows `--` fallback string.

### 4. Category_Chart

**HTML element:** `<canvas id="category-chart">` wrapped in `<div id="chart-container">`.

Managed as a Chart.js 4.x `"pie"` instance stored in module-level variable `let chartInstance = null`.

**Update strategy:**
- If `chartInstance` exists: mutate `chartInstance.data.labels`, `chartInstance.data.datasets[0].data`, then call `chartInstance.update()`.
- On first render: instantiate with `new Chart(ctx, config)`.

**Placeholder state (no transactions / all deleted):** hide `<canvas>`, show `<div id="chart-placeholder">` with "No spending data available."

**CDN failure fallback:** wrap Chart.js usage in a `typeof Chart !== 'undefined'` guard. If Chart.js is absent, the chart container shows "Chart unavailable — could not load charting library."

**Legend:** Chart.js built-in legend is used (`plugins.legend.display: true`). Each label shows `Category (XX.X%)` by using a custom `generateLabels` callback that appends the percentage.

### 5. Storage Module

Uses `window.localStorage` with key `"transactions"`.

| Function | Behaviour |
|---|---|
| `saveToStorage(transactions)` | `JSON.stringify` → `localStorage.setItem`. Catches `QuotaExceededError` and displays a dismissible banner. |
| `loadFromStorage()` | `localStorage.getItem` → `JSON.parse`. Returns `[]` on missing key, invalid JSON, or missing required fields. Displays a dismissible error banner if recovery was needed. |

**Required transaction fields:** `id` (string UUID), `name` (string), `amount` (number), `category` (string).

---

## Data Models

### Transaction Object

```js
{
  id:       String,   // UUID v4, e.g. "3f2504e0-4f89-11d3-9a0c-0305e82c3301"
  name:     String,   // 1–100 characters, trimmed
  amount:   Number,   // 0.01–999999.99, rounded to 2 decimal places
  category: String    // "Food" | "Transport" | "Fun"
}
```

### Application State

```js
// In-memory state (module-level variables in js/app.js)
let transactions = [];   // Transaction[]  — single source of truth
let currentPage  = 1;    // Number         — active pagination page (1-indexed)
let chartInstance = null; // Chart | null  — Chart.js instance singleton
```

### LocalStorage Schema

```json
{
  "transactions": "[{\"id\":\"...\",\"name\":\"...\",\"amount\":9.99,\"category\":\"Food\"},...]"
}
```

The value under `"transactions"` is always a JSON-stringified array of Transaction objects. An empty array is stored as `"[]"`.

### Category Totals (derived, not stored)

```js
// Computed on every render of the chart
const totals = transactions.reduce((acc, t) => {
  acc[t.category] = (acc[t.category] ?? 0) + t.amount;
  return acc;
}, {});
// { Food: 42.50, Transport: 15.00, Fun: 0 }
```

Only categories with `total > 0` appear in the chart. Categories rounding to `0.0%` of the grand total are omitted from both the chart segments and the legend.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Whitespace-only names are rejected

*For any* string composed entirely of whitespace characters, submitting it as the Item Name field value SHALL leave the transaction list unchanged and display a validation error.

**Validates: Requirements 1.2, 1.3**

---

### Property 2: Valid submission grows the transaction list by one

*For any* valid combination of Item Name (non-empty, ≤100 chars), Amount (0.01–999999.99), and Category (Food/Transport/Fun), submitting the form SHALL add exactly one transaction to the list, so the list length increases by one.

**Validates: Requirements 1.4, 2.3**

---

### Property 3: LocalStorage round-trip preserves all transaction fields

*For any* transaction list containing 0 to 1000 transactions where each transaction has all required fields with valid values, serializing the list to LocalStorage and then deserializing it SHALL produce a list where every transaction's `id`, `name`, `amount`, and `category` fields match the originals by value.

**Validates: Requirements 6.1, 6.2, 6.5**

---

### Property 4: Balance reflects the exact sum of all transaction amounts

*For any* non-empty set of transactions, the displayed balance SHALL equal the arithmetic sum of all `amount` values formatted to exactly 2 decimal places with a currency symbol prefix.

**Validates: Requirements 4.2, 4.3**

---

### Property 5: Deleting a transaction removes it from all components atomically

*For any* transaction list with at least one entry, deleting any single transaction SHALL remove it from the Transaction_List, subtract its amount from the Balance_Display, and remove its contribution from the Category_Chart — all within the same render cycle, with no previously deleted transactions visible afterwards.

**Validates: Requirements 3.2, 3.4**

---

### Property 6: Chart segment percentages sum to 100%

*For any* non-empty set of transactions that produce at least one positive category total, the legend percentages displayed by the Category_Chart SHALL sum to 100% (where each percentage is `(category total / grand total) × 100`, rounded to one decimal place, and categories rounding to 0.0% are omitted).

**Validates: Requirements 5.2, 5.5, 5.6**

---

### Property 7: Category_Chart only shows positive-amount categories

*For any* transaction list, the Category_Chart SHALL render a segment for a given category if and only if that category has at least one transaction with a positive amount (i.e., total > 0).

**Validates: Requirements 5.1, 5.6**

---

## Error Handling

| Failure Scenario | Detection | Recovery |
|---|---|---|
| Form submitted with empty/invalid fields | Validator returns errors before any mutation | Inline error messages per field; no transaction added |
| LocalStorage unavailable on init | `try/catch` around `localStorage.getItem` | Init with empty array; show dismissible error banner |
| Stored JSON is malformed or missing required fields | `JSON.parse` throws or field check fails | Init with empty array; show dismissible error banner |
| LocalStorage `setItem` throws `QuotaExceededError` | `try/catch` around `localStorage.setItem` | Show dismissible error banner; in-memory state unchanged |
| `localStorage.removeItem` fails during deletion | `try/catch` | Abort delete; keep transaction in list; show error message |
| Chart.js CDN fails to load | `typeof Chart !== 'undefined'` guard | All features except chart remain functional; chart container shows unavailability message |
| Balance_Display render throws | `try/catch` in `renderBalanceDisplay()` | Show `--` fallback string; other components unaffected |

**Error message UI pattern:** A `<div id="error-banner" role="alert">` element at the top of the page. Dismissible via a close button. Multiple simultaneous messages stack vertically. Errors do not block user interactions.

---

## Testing Strategy

This feature is a client-side UI application with LocalStorage I/O. Property-based testing (PBT) applies to the pure logic layers (validation, serialization, calculation). UI interaction and layout concerns are covered by example-based and integration tests.

### Unit Tests (example-based)

Focus on specific behaviours and boundary conditions:

- Validator rejects empty string, whitespace-only string, amount = 0, amount = 1,000,000, amount with 3 decimal places, missing category
- Validator accepts boundary values: amount = 0.01, amount = 999,999.99, name exactly 100 chars
- `renderBalanceDisplay()` formats `0` as `$0.00`, formats `1234567.89` correctly, shows `--` on thrown error
- Category_Chart: empty transaction list shows placeholder, not canvas
- Pagination: 51 transactions shows page 1 of 50 entries + controls; page 2 shows 1 entry
- Deletion of last transaction shows empty-state placeholder in both list and chart

### Property-Based Tests

Use a PBT library appropriate for the target language. Since this is Vanilla JS, use **[fast-check](https://github.com/dubzzz/fast-check)** (loadable from jsDelivr in a test HTML harness, or via Node.js + a test runner for CI).

Minimum 100 iterations per property. Each test is tagged with the design property it validates.

**Property test configurations:**

```
Feature: expense-budget-visualizer, Property 1: whitespace-names-rejected
  Generator: fc.string().filter(s => s.trim() === '')
  Assert:    validateForm({ name: s, amount: 5, category: 'Food' }).errors.name is defined
             && transactions.length is unchanged

Feature: expense-budget-visualizer, Property 2: valid-submission-grows-list
  Generator: fc.record({ name: fc.string(1,100).filter(s=>s.trim().length>0),
                         amount: fc.float({ min:0.01, max:999999.99, noNaN:true }),
                         category: fc.constantFrom('Food','Transport','Fun') })
  Assert:    addTransaction(t) results in transactions.length increasing by 1

Feature: expense-budget-visualizer, Property 3: localstorage-round-trip
  Generator: fc.array(validTransactionArbitrary, { minLength:0, maxLength:1000 })
  Assert:    loadFromStorage(saveToStorage(list)) deep-equals list

Feature: expense-budget-visualizer, Property 4: balance-exact-sum
  Generator: fc.array(validTransactionArbitrary, { minLength:1, maxLength:1000 })
  Assert:    computeBalance(transactions) === transactions.reduce((s,t)=>s+t.amount, 0)
             formatted to 2 decimal places

Feature: expense-budget-visualizer, Property 5: delete-removes-atomically
  Generator: fc.array(validTransactionArbitrary, {minLength:1}) + fc.nat() (index)
  Assert:    after deleteTransaction(id), transactions does not contain id,
             balance equals sum of remaining amounts,
             chart totals do not include deleted transaction's amount

Feature: expense-budget-visualizer, Property 6: chart-percentages-sum-to-100
  Generator: fc.array(validTransactionArbitrary, {minLength:1})
  Assert:    sum of computed category percentages (rounded to 1dp, omitting 0.0%) === 100.0

Feature: expense-budget-visualizer, Property 7: chart-only-positive-categories
  Generator: fc.array(validTransactionArbitrary)
  Assert:    every category in chart data has total > 0,
             and every category with total > 0 appears in chart data
```

### Integration Tests

- App initialises with persisted data from a pre-seeded localStorage and renders correct list, balance, and chart
- CDN failure simulation: `Chart` undefined → chart placeholder shown, form and list still functional
- `QuotaExceededError` simulation: error banner shown, in-memory state intact
- Responsive layout: viewport resize to 320px, 768px, 1024px — no horizontal overflow (can use Playwright or manual)

### Accessibility

- All form inputs have `<label>` elements with `for` attributes
- Error messages use `role="alert"` for screen-reader announcement
- Delete buttons have `aria-label="Delete [item name]"` for descriptive accessible names
- Focus is returned to the Item Name input after a successful add
- Color contrast meets WCAG 2.1 AA (verified manually)

> Note: Full WCAG compliance validation requires manual testing with assistive technologies and expert accessibility review.
