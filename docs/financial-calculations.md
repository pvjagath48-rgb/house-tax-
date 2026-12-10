# NIVARA — Financial Calculations & Accounting Rules

## Integer Paise Precision

All monetary aggregations are computed in **integer paise** (`1 INR = 100 paise`) via `toPaise()` and converted back to 2-decimal INR via `paiseToRupees()` using `decimal.js` (`ROUND_HALF_UP`). This eliminates IEEE-754 floating-point drift across multi-thousand-row summations.

Implementation: `backend/src/services/financialCalculations.ts` and `backend/src/utils/money.ts`.

## Core Financial Formulas

### 1. Assessed Tax

- **Scope**: Active `tax_assessments` where `status <> 'cancelled'`.
- **Formula**:
  $$\text{Assessed Tax (paise)} = \sum_{a \in \text{ValidAssessments}} \text{toPaise}(a.\text{total\_payable})$$
- **Rule**: Cancelled or superseded assessments are always excluded from financial demand and outstanding calculations.

### 2. Gross Payment Collections

- **Scope**: `payments` with captured statuses ONLY:
  - Included: `'verified'`, `'partially_refunded'`, `'refunded'`
  - Excluded: `'created'`, `'pending'`, `'authorized'`, `'failed'`
- **Formula**:
  $$\text{Gross Collections (paise)} = \sum_{p \in \text{CapturedPayments}} \text{toPaise}(p.\text{amount})$$
- **Rule**: Partial payments on the same assessment are summed by individual payment record without double-counting.

### 3. Refunds

- **Scope**:
  - Primary source: `payment_refunds` rows linked to captured payments where `status = 'processed'` (excluding `'pending'` and `'failed'` refund attempts).
  - Fallback source: If a payment has `status = 'refunded'` or `refunded_amount > 0` without `payment_refunds` rows, uses `min(payment.amount, refunded_amount || payment.amount)`.
  - Per-payment refund totals are capped at the parent payment's captured amount.

### 4. Net Collections

- **Formula**:
  $$\text{Net Collections (paise)} = \text{Gross Collections (paise)} - \text{Processed Refunds (paise)}$$

### 5. Outstanding Tax Balance

- **Formula** (per valid non-cancelled assessment $a$):
  - If captured payments exist in `payments` for $a$:
    $$\text{Net Paid}_a = \max(0, \text{Captured}_a - \text{Processed Refunds}_a)$$
  - Otherwise (legacy/seeded assessment without `payments` rows):
    $$\text{Net Paid}_a = \text{toPaise}(a.\text{amount\_paid})$$
  - Assessment Outstanding:
    $$\text{Outstanding}_a = \max(0, \text{toPaise}(a.\text{total\_payable}) - \text{Net Paid}_a)$$
  - Total Outstanding Balance is the sum of $\text{Outstanding}_a$ across all valid assessments in scope.

### 6. Collection Efficiency

- **Formula**:
  $$\text{Collection Efficiency (\%)} = \begin{cases} \text{round}_2\left(\frac{\text{Net Collections (paise)}}{\text{Assessed Tax (paise)}} \times 100\right) & \text{if Assessed Tax} > 0 \\ 0 & \text{otherwise} \end{cases}$$

### 7. Period-over-Period Comparisons

- Previous equivalent period comparisons are computed exclusively from actual database records in the preceding financial year (when filtering by `financialYear`) or equal-length preceding date range (when filtering by `from`/`to`, `month`, or `quarter`).
- When no period filter is active or when the previous period base is `0`, `changePercent` is `null` — fabricated percentages are never displayed.
