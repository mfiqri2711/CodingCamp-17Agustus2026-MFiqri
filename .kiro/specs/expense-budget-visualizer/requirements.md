# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application that enables users to track personal expenses by category, view a running total balance, and visualize spending distribution through an interactive pie chart. The app operates entirely in the browser using HTML, CSS, and Vanilla JavaScript, with all data persisted in the browser's LocalStorage. No backend, build tooling, or framework dependencies are required.

## Glossary

- **App**: The Expense & Budget Visualizer single-page web application.
- **Transaction**: A single expense record consisting of a name, amount, and category.
- **Transaction_List**: The scrollable UI component that displays all stored transactions.
- **Input_Form**: The HTML form component through which users enter transaction data.
- **Validator**: The client-side logic that checks form fields for completeness and correctness before submission.
- **Balance_Display**: The UI element at the top of the page that shows the running total of all transaction amounts.
- **Category_Chart**: The pie chart component that visualizes spending distribution across categories.
- **Storage**: The browser's LocalStorage API used to persist transaction data between sessions.
- **Category**: One of the predefined spending classifications: Food, Transport, or Fun.

---

## Requirements

### Requirement 1: Transaction Input

**User Story:** As a user, I want to enter expense details through a form, so that I can record transactions quickly without any complex setup.

#### Acceptance Criteria

1. THE Input_Form SHALL provide three fields: Item Name (text, maximum 100 characters), Amount (numeric, accepts values between 0.01 and 999,999.99 with up to 2 decimal places), and Category (select with options: Food, Transport, Fun).
2. WHEN the user submits the Input_Form, THE Validator SHALL verify that the Item Name field is non-empty, the Amount field contains a value between 0.01 and 999,999.99, and the Category field has a selected value.
3. IF the user submits the Input_Form with one or more invalid or empty fields, THEN THE Validator SHALL display an inline error message identifying each invalid field and SHALL NOT add a transaction.
4. WHEN all fields pass validation, THE App SHALL add the transaction to the Transaction_List, update the Balance_Display, update the Category_Chart, and reset the Input_Form to its default state with Item Name and Amount fields empty and Category field showing no selection.
5. WHEN all fields pass validation, THE App SHALL persist the transaction to Storage before resetting the Input_Form.

---

### Requirement 2: Transaction List Display

**User Story:** As a user, I want to see all my recorded transactions in a scrollable list, so that I can review my spending history at a glance.

#### Acceptance Criteria

1. THE Transaction_List SHALL display all stored transactions, each showing the Item Name truncated to a maximum of 100 characters, Amount formatted as a non-negative currency value with 2 decimal places and a currency symbol, and Category.
2. WHILE the number of transactions exceeds the visible area of the Transaction_List, THE Transaction_List SHALL remain scrollable without expanding the page layout.
3. WHEN a new transaction is added, THE Transaction_List SHALL prepend the new transaction entry to the top of the list without a full page reload.
4. IF no transactions have been recorded, THEN THE Transaction_List SHALL display a placeholder message indicating that no transactions are available.
5. IF the Transaction_List fails to load stored transactions, THEN THE Transaction_List SHALL display an error message indicating that transactions could not be retrieved.
6. WHEN the Transaction_List contains more than 1000 transactions, THE Transaction_List SHALL display transactions in pages of 50 entries, with controls to navigate between pages.

---

### Requirement 3: Transaction Deletion

**User Story:** As a user, I want to delete individual transactions, so that I can correct mistakes or remove outdated entries.

#### Acceptance Criteria

1. THE Transaction_List SHALL render a delete control for each transaction entry.
2. WHEN the user activates the delete control on a transaction entry, THE App SHALL remove that transaction from the Transaction_List, remove it from Storage, update the Balance_Display to reflect the removed transaction's amount, and update the Category_Chart to reflect the removed transaction's category.
3. IF Storage fails to remove the transaction, THEN THE App SHALL retain the transaction in the Transaction_List, preserve the existing Balance_Display and Category_Chart values, and display an error message indicating the deletion did not complete.
4. WHEN the user activates the delete control on a transaction entry, THE App SHALL reflect all updated values in the Transaction_List, Balance_Display, and Category_Chart within the same render cycle, with no previously removed transactions visible.

---

### Requirement 4: Total Balance Display

**User Story:** As a user, I want to see my total balance prominently at the top of the page, so that I always know my cumulative spend.

#### Acceptance Criteria

1. THE Balance_Display SHALL be positioned at the top of the App viewport and remain visible without scrolling on any viewport width from 320px to 2560px.
2. THE Balance_Display SHALL show the sum of all transaction amounts formatted as a decimal number with exactly 2 decimal places and a currency symbol prefix (e.g., "$0.00"), where individual amounts may be positive or negative.
3. WHEN a transaction is added or deleted, THE Balance_Display SHALL update to reflect the new total within the same render cycle.
4. WHEN no transactions exist, THE Balance_Display SHALL show a value of zero formatted as a currency value with exactly 2 decimal places and a currency symbol prefix (e.g., "$0.00").
5. IF the computed total balance cannot be displayed due to a rendering error, THEN THE Balance_Display SHALL show a fallback indicator in place of the currency value, leaving all other UI elements unaffected.

---

### Requirement 5: Spending Distribution Chart

**User Story:** As a user, I want to see a pie chart of my spending by category, so that I can understand where my money is going.

#### Acceptance Criteria

1. THE Category_Chart SHALL render a pie chart with one segment per Category that has at least one associated transaction with a positive amount greater than 0.
2. WHEN transactions exist across multiple categories, THE Category_Chart SHALL size each segment proportionally to the total amount spent in that category relative to the grand total, where each segment's percentage is calculated as (category total / grand total) x 100, rounded to one decimal place.
3. WHEN a transaction is added or deleted, THE Category_Chart SHALL update to reflect the new category totals within the same render cycle.
4. WHEN all transactions are deleted, THE Category_Chart SHALL display a placeholder state in place of the pie chart indicating no data is available.
5. THE Category_Chart SHALL include a legend that labels each segment with the Category name and its corresponding percentage of total spend, where percentages across all segments sum to 100%.
6. IF a Category's total spend rounds to 0.0% of the grand total, THEN THE Category_Chart SHALL omit that segment and its legend entry from the chart.

---

### Requirement 6: Data Persistence

**User Story:** As a user, I want my transactions to be saved between browser sessions, so that I do not lose my data when I close or refresh the page.

#### Acceptance Criteria

1. WHEN a transaction is added, THE Storage SHALL serialize the full transaction list to JSON and persist it to LocalStorage under the key "transactions".
2. WHEN a transaction is deleted, THE Storage SHALL serialize the updated transaction list to JSON and persist it to LocalStorage under the key "transactions", overwriting the previous entry.
3. WHEN the App initializes, THE App SHALL read the transaction list from Storage, deserialize it, and render all persisted transactions in the Transaction_List, the Balance_Display, and the Category_Chart.
4. IF LocalStorage is unavailable or the value stored under the key "transactions" cannot be parsed as JSON or is missing one or more required transaction fields on initialization, THEN THE App SHALL initialize with an empty transaction list and display a dismissible error message within the page that does not prevent the user from adding new transactions.
5. THE Storage SHALL ensure that serializing a transaction list containing between 0 and 1000 transactions, each with all required fields present and holding valid values, to LocalStorage and then deserializing it produces a transaction list where each transaction's fields match the original by value.

---

### Requirement 7: Responsive and Performant UI

**User Story:** As a user, I want the app to respond instantly to my interactions, so that I can enter and review expenses without noticeable delay.

#### Acceptance Criteria

1. WHEN the user interacts with the Input_Form, Transaction_List, or delete controls, THE App SHALL update all affected UI components within 100ms on a modern browser (Chrome, Firefox, Edge, Safari).
2. THE App SHALL render correctly on viewport widths from 320px to 2560px without horizontal scrolling or layout overflow.
3. THE App SHALL load and reach an interactive state using only one HTML file, one CSS file inside a css/ directory, and one JavaScript file inside a js/ directory, with no build step required.
4. WHERE Chart.js is used as the charting library, THE App SHALL load Chart.js from a CDN reference and SHALL NOT bundle it as a local file dependency.
5. IF Chart.js fails to load from the CDN, THEN THE App SHALL remain functional for all features except the Category_Chart and SHALL display an error message indicating the chart is unavailable.
6. THE App layout SHALL reflow into defined breakpoints: desktop (viewport width >= 1024px), tablet (768px to 1023px), and mobile (320px to 767px), with all interactive controls reachable without horizontal scrolling at each breakpoint.
