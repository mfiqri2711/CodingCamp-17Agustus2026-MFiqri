# Implementation Plan: Expense & Budget Visualizer

## Overview

Implement a zero-dependency, client-side SPA using plain HTML, CSS, and Vanilla JavaScript. The app lets users record expenses by category, view a running balance, and visualize spending via a Chart.js pie chart. All state is persisted to `localStorage`. Delivered as three files: `index.html`, `css/styles.css`, `js/app.js`.

---

## Tasks

- [x] 1. Set up project structure and HTML skeleton
  - Create `index.html` with semantic markup: `<form id="transaction-form">`, `<ul id="transaction-list">` inside `<div id="transaction-list-container">`, `<div id="balance-display">`, `<canvas id="category-chart">` wrapped in `<div id="chart-container">`, `<div id="chart-placeholder">`, `<div id="error-banner" role="alert">`, and `<div id="pagination-controls">`
  - Add inline error containers `#error-name`, `#error-amount`, `#error-category` (hidden by default)
  - Add Chart.js 4.x CDN `<script>` tag from jsDelivr before the app script tag
  - Create `css/styles.css` and `js/app.js` as empty files
  - Wire `<link>` and `<script src="js/app.js">` into `index.html`
  - Add `<label for="...">` elements for all three form inputs
  - _Requirements: 7.3, 7.4, 1.1_

- [x] 2. Implement Storage Module
  - [x] 2.1 Implement `saveToStorage(transactions)` in `js/app.js`
    - `JSON.stringify` the array and call `localStorage.setItem('transactions', ...)`
    - Wrap in `try/catch`; on `QuotaExceededError`, display a dismissible error banner
    - _Requirements: 6.1, 6.2_

  - [x] 2.2 Implement `loadFromStorage()` in `js/app.js`
    - `localStorage.getItem('transactions')` → `JSON.parse`
    - Validate each entry has `id`, `name`, `amount`, `category`; return `[]` on missing key, invalid JSON, or missing fields
    - Show dismissible error banner if recovery was needed
    - _Requirements: 6.3, 6.4_

  - [ ]* 2.3 Write property test for localStorage round-trip
    - **Property 3: LocalStorage round-trip preserves all transaction fields**
    - Use `fast-check`: `fc.array(validTransactionArbitrary, { minLength: 0, maxLength: 1000 })`
    - Assert `loadFromStorage()` after `saveToStorage(list)` deep-equals `list`
    - **Validates: Requirements 6.1, 6.2, 6.5**

- [x] 3. Implement Validation Module
  - [x] 3.1 Implement `validateForm({ name, amount, category })` in `js/app.js`
    - Item Name: non-empty after trim, ≤ 100 characters
    - Amount: finite number, `0.01 ≤ value ≤ 999999.99`, ≤ 2 decimal places
    - Category: must be one of `["Food", "Transport", "Fun"]`
    - Return an object `{ valid: boolean, errors: { name?, amount?, category? } }`
    - _Requirements: 1.2, 1.3_

  - [ ]* 3.2 Write property test for whitespace-only name rejection
    - **Property 1: Whitespace-only names are rejected**
    - Use `fast-check`: `fc.string().filter(s => s.trim() === '')`
    - Assert `validateForm({ name: s, amount: 5, category: 'Food' }).errors.name` is defined
    - **Validates: Requirements 1.2, 1.3**

  - [ ]* 3.3 Write property test for valid submission acceptance
    - **Property 2: Valid submission grows the transaction list by one**
    - Use `fast-check`: `fc.record({ name: fc.string(1, 100).filter(s => s.trim().length > 0), amount: fc.float({ min: 0.01, max: 999999.99, noNaN: true }), category: fc.constantFrom('Food', 'Transport', 'Fun') })`
    - Assert `validateForm(t).valid === true` for all generated inputs
    - **Validates: Requirements 1.4, 2.3**

- [x] 4. Checkpoint — Ensure all tests pass
  - Ensure `validateForm` unit tests and property tests pass; ensure `loadFromStorage`/`saveToStorage` tests pass. Ask the user if questions arise.

- [x] 5. Implement Transaction Module and State
  - [x] 5.1 Define module-level state variables in `js/app.js`
    - `let transactions = []`, `let currentPage = 1`, `let chartInstance = null`
    - _Requirements: 6.3_

  - [x] 5.2 Implement `addTransaction({ name, amount, category })` in `js/app.js`
    - Generate UUID v4 for `id`
    - Push new transaction object to `transactions[]`
    - Call `saveToStorage(transactions)`
    - Reset `currentPage` to 1
    - Trigger renders: `renderTransactionList()`, `renderBalanceDisplay()`, `renderChart()`
    - _Requirements: 1.4, 1.5, 2.3_

  - [ ]* 5.3 Write property test for addTransaction growing the list
    - **Property 2 (implementation): Valid submission grows the transaction list by one**
    - Assert that after `addTransaction(t)`, `transactions.length` increases by exactly 1
    - **Validates: Requirements 1.4, 2.3**

  - [x] 5.4 Implement `deleteTransaction(id)` in `js/app.js`
    - Filter `id` out of `transactions[]`
    - Call `saveToStorage(transactions)` inside a `try/catch`; on failure, re-add transaction, show error message, and abort
    - Reset `currentPage` to 1
    - Trigger renders: `renderTransactionList()`, `renderBalanceDisplay()`, `renderChart()`
    - _Requirements: 3.2, 3.3, 3.4_

  - [ ]* 5.5 Write property test for atomic delete across all components
    - **Property 5: Deleting a transaction removes it from all components atomically**
    - Use `fast-check`: `fc.array(validTransactionArbitrary, { minLength: 1 })` + `fc.nat()` (index)
    - Assert `transactions` does not contain the deleted `id`, balance equals sum of remaining amounts, chart totals exclude the deleted amount
    - **Validates: Requirements 3.2, 3.4**

- [x] 6. Implement Render Module — Balance Display
  - [x] 6.1 Implement `renderBalanceDisplay()` in `js/app.js`
    - Sum all `transactions[].amount` with `reduce`
    - Format using `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })`
    - Write result to `#balance-display` text content
    - Wrap in `try/catch`; on error, display `--` fallback
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [ ]* 6.2 Write property test for balance exact sum
    - **Property 4: Balance reflects the exact sum of all transaction amounts**
    - Use `fast-check`: `fc.array(validTransactionArbitrary, { minLength: 1, maxLength: 1000 })`
    - Assert `computeBalance(transactions)` equals `transactions.reduce((s, t) => s + t.amount, 0)` formatted to 2 decimal places
    - **Validates: Requirements 4.2, 4.3**

- [x] 7. Implement Render Module — Transaction List and Pagination
  - [x] 7.1 Implement `getPageSlice(transactions, page)` in `js/app.js`
    - Return the slice of 50 entries for the given page (1-indexed)
    - _Requirements: 2.6_

  - [x] 7.2 Implement `renderPaginationControls(totalPages)` in `js/app.js`
    - Render Prev/Next buttons and `Page X of Y` indicator into `#pagination-controls`
    - Hide controls when `totalPages <= 1`
    - _Requirements: 2.6_

  - [x] 7.3 Implement `renderTransactionList()` in `js/app.js`
    - If `transactions` is empty, render `<li class="placeholder">No transactions yet.</li>`
    - Otherwise render the current page slice via `getPageSlice()`
    - Each `<li>` shows item name (truncated with CSS), amount formatted as `$x,xxx.xx`, category badge, and delete button `<button class="btn-delete" data-id="<uuid>" aria-label="Delete [item name]">`
    - Call `renderPaginationControls()` after rendering
    - On load error, render `<li class="error-msg">Transactions could not be retrieved.</li>`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1_

- [x] 8. Implement Render Module — Category Chart
  - [x] 8.1 Implement category totals computation helper in `js/app.js`
    - Use `reduce` to build `{ Food: n, Transport: n, Fun: n }` from `transactions[]`
    - Omit categories with `total <= 0` from output
    - _Requirements: 5.1, 5.6_

  - [x] 8.2 Implement `renderChart()` in `js/app.js`
    - If no transactions (or all totals are 0): hide `<canvas>`, show `#chart-placeholder`
    - Guard with `typeof Chart !== 'undefined'`; if absent, show "Chart unavailable" message
    - On first render: `new Chart(ctx, config)` with `type: 'pie'`, store in `chartInstance`
    - On subsequent renders: mutate `chartInstance.data.labels` and `.datasets[0].data`, call `chartInstance.update()`
    - Implement custom `generateLabels` callback to append `(XX.X%)` to each legend label
    - Omit categories where `(total / grandTotal) * 100` rounds to `0.0%`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 7.4, 7.5_

  - [ ]* 8.3 Write property test for chart percentages summing to 100%
    - **Property 6: Chart segment percentages sum to 100%**
    - Use `fast-check`: `fc.array(validTransactionArbitrary, { minLength: 1 })`
    - Assert sum of computed category percentages (rounded to 1 dp, omitting 0.0%) equals `100.0`
    - **Validates: Requirements 5.2, 5.5, 5.6**

  - [ ]* 8.4 Write property test for chart only showing positive categories
    - **Property 7: Category_Chart only shows positive-amount categories**
    - Use `fast-check`: `fc.array(validTransactionArbitrary)`
    - Assert every category in chart data has `total > 0`, and every category with `total > 0` appears in chart data
    - **Validates: Requirements 5.1, 5.6**

- [x] 9. Checkpoint — Ensure all tests pass
  - Ensure balance, transaction list, and chart render tests all pass. Ask the user if questions arise.

- [x] 10. Implement Event Binding and Init
  - [x] 10.1 Implement `bindEvents()` in `js/app.js`
    - Bind `submit` on `#transaction-form`: call `validateForm()`, show/hide inline errors, on success call `addTransaction()`, reset form, return focus to `#input-name`
    - Bind `click` on `#transaction-list` (event delegation): on `.btn-delete` clicks, call `deleteTransaction(data-id)`
    - Bind `click` on pagination Prev/Next buttons: decrement/increment `currentPage`, call `renderTransactionList()`
    - _Requirements: 1.2, 1.3, 1.4, 3.1, 3.2, 2.6, 7.1_

  - [x] 10.2 Implement `init()` in `js/app.js`
    - Call `loadFromStorage()` and assign result to `transactions`
    - Call `renderTransactionList()`, `renderBalanceDisplay()`, `renderChart()`
    - Call `bindEvents()`
    - _Requirements: 6.3, 6.4_

  - [x] 10.3 Call `init()` at the bottom of `js/app.js` (DOMContentLoaded guard)
    - _Requirements: 7.3_

- [x] 11. Implement CSS — Layout and Responsive Breakpoints
  - [x] 11.1 Write base styles in `css/styles.css`
    - Fixed-position or sticky `#balance-display` in the page header, visible at all viewport widths 320px–2560px
    - Fixed-height scrollable `#transaction-list-container` (no page layout expansion)
    - `text-overflow: ellipsis` on transaction item names
    - Category badge styles for Food, Transport, Fun
    - Hidden-by-default inline error styles (`#error-name`, `#error-amount`, `#error-category`)
    - `#error-banner` stacking styles and dismiss button
    - `#chart-placeholder` and chart-unavailable message styles
    - _Requirements: 2.2, 4.1, 7.2_

  - [x] 11.2 Add responsive breakpoints
    - Desktop (≥ 1024px): side-by-side form + chart layout
    - Tablet (768px–1023px): stacked layout with adjusted column widths
    - Mobile (320px–767px): single-column layout, all controls reachable without horizontal scrolling
    - _Requirements: 7.2, 7.6_

- [x] 12. Wire error banner dismiss functionality
  - Implement close-button logic in `js/app.js` that removes or hides individual banner messages on click
  - Ensure multiple simultaneous messages stack vertically and each is individually dismissible
  - _Requirements: 6.4_

- [x] 13. Final Checkpoint — End-to-end verification
  - Ensure all unit tests and property tests pass
  - Verify: add a transaction → list updates, balance updates, chart updates
  - Verify: delete a transaction → all three components update within the same render cycle
  - Verify: reload page → persisted data renders correctly
  - Verify: 320px viewport → no horizontal scroll
  - Ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Property tests use [fast-check](https://github.com/dubzzz/fast-check) (Node.js + test runner, e.g. Vitest or Jest, for CI)
- Each task references specific requirements for full traceability
- The `chartInstance` singleton must never be destroyed and re-created — always mutate in place to avoid canvas reuse errors
- UUID v4 generation: use `crypto.randomUUID()` (available in all modern browsers) without any external library
- `computeBalance` can be a pure helper extracted from `renderBalanceDisplay` to make it independently testable

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1", "2.2", "3.1", "5.1"] },
    { "id": 1, "tasks": ["2.3", "3.2", "3.3", "5.2"] },
    { "id": 2, "tasks": ["5.3", "5.4", "6.1", "7.1"] },
    { "id": 3, "tasks": ["5.5", "6.2", "7.2", "8.1"] },
    { "id": 4, "tasks": ["7.3", "8.2"] },
    { "id": 5, "tasks": ["8.3", "8.4", "10.1"] },
    { "id": 6, "tasks": ["10.2", "11.1"] },
    { "id": 7, "tasks": ["10.3", "11.2"] },
    { "id": 8, "tasks": ["12.1"] }
  ]
}
```
