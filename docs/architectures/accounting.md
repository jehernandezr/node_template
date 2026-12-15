# Accounting for companies and natural persons

One product with two audiences: companies (legal persons, and natural persons who must keep books) that keep their accounting under the Colombian rules, and natural persons who track their income, expenses, assets and debts and prepare their income tax return.

Gap ids (G1 to G20) refer to [README.md](README.md).

## The rules it follows

| Area                 | Companies                                                                                                        | Natural persons                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Accounting framework | IFRS as adopted in Colombia (Decree 2420 of 2015): group 1 full IFRS, group 2 IFRS for SMEs, group 3 simplified  | No framework required unless they keep books; cash-basis tracking                                      |
| Chart of accounts    | The PUC structure (classes 1 to 9) as the common base, with the tenant's own sub-accounts, and IFRS mapping      | A simple chart: income by type, expenses by category, assets, debts                                    |
| Taxes                | VAT, withholdings at source, ICA per municipality, income tax, the simple regime (RST) when chosen               | Income tax return by schedules (labor, capital, non-labor, pensions, dividends), withholdings received |
| Electronic documents | Electronic invoice, credit and debit notes, support document for non-obligated sellers, electronic payroll (G16) | Received invoices as support of expenses and deductions                                                |
| Reports              | Financial statements, trial balance, general and journal books, exogenous information, tax returns (G20)         | Net worth, income and expense summary, a draft of the return                                           |
| Retention            | Books and supports for ten years (G10)                                                                           | Supports for as long as the return can be reviewed                                                     |

## Tenants and books

- The tenant is the accounting firm or the company that subscribes. A firm manages many companies; each company is a **book** with its own chart, periods, currency and framework.
- A natural person is a tenant of one person with one personal book. If they keep books for a business, they get a company book too.
- Permissions per book: accountant, assistant, auditor (read only), owner (approves and closes). The fiscal auditor (revisor fiscal) gets read access and the audit trail.

## Services

| Service      | Owns                                                                                                                           | Built on                        |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| `books`      | Books, charts of accounts, cost centers, third parties (NIT or ID with their tax attributes), periods                          | `crud` archetype                |
| `ledger`     | The journal, balances per account, third party and cost center, period close and reopen with approval                          | `@platform/ledger` (G5), G4, G9 |
| `documents`  | Source documents: sales and purchase invoices, receipts, payroll, bank movements; each one posts an entry through its template | G1, G16                         |
| `taxes`      | Tax rules by year, municipality and third party: VAT, withholdings, ICA; tax calendars and reminders                           | G15, scheduled jobs             |
| `banking`    | Bank statement import (files or open finance), categorization rules, bank reconciliation                                       | G7, G8                          |
| `einvoicing` | Issuing and receiving electronic documents through a DIAN provider, their status and the e-mailed XML/PDF                      | G16                             |
| `statements` | Financial statements, books, exogenous information, the income tax draft for persons                                           | G20, G11                        |
| `personal`   | The personal finance view: budgets, goals, debts, investments, the tax schedules                                               | Reads `ledger`, the AI module   |

## Posting

```mermaid
sequenceDiagram
  participant U as Accountant
  participant D as documents
  participant T as taxes
  participant L as ledger
  participant E as einvoicing
  U->>D: record a sales invoice
  D->>T: compute VAT, withholdings, ICA for the third party
  D->>L: post the entry from the document template
  L-->>D: entry id (balanced, in an open period)
  D->>E: issue the electronic invoice
  E-->>D: CUFE and DIAN status
```

- A document posts through a template (accounts, sides, taxes), so a user never builds a sales entry by hand; manual journal entries exist for adjustments and need approval above a threshold (G9).
- A posted document is not edited: it is voided with a reversing entry and a credit note when the DIAN requires one.
- A closed period refuses entries; reopening it is an approved action that is audited.
- Foreign currency entries keep the original amount and the rate; the month-end revaluation is a job that posts the difference (G4).

## Bank reconciliation

- Statements arrive as files from each bank or through open finance APIs (G7) and land as bank movements.
- Rules match them to posted entries (amount, date window, reference, third party), propose entries for fees and GMF, and leave the rest as exceptions (G8).
- The reconciliation report per account and month is part of the close.

## Natural persons

- Accounts are their bank accounts, cards, loans and investments; movements come from statements or are typed in.
- Categories map to the income tax schedules, so at year end the product drafts the return: income per schedule, costs and deductions with their limits, withholdings, net worth at December 31.
- The AI module categorizes movements and answers questions over the person's own data, with the same tenant isolation as everything else.

## Close and reports

- Monthly close: depreciation, accruals, revaluation, reconciliation done, trial balance balanced; then the period locks.
- Year end: closing entries to equity, financial statements with notes, exogenous information files in the DIAN format of that year (G20).
- Reports run as long jobs (G11) and their output is stored as files (G1) with legal retention (G10).

## What the template must add for this system

G1 files, G3 idempotency keys, G4 decimal, G5 ledger, G7 partner integrations (banks, DIAN provider), G8 reconciliation, G9 approvals, G10 immutable records, G11 long jobs, G15 tax rules, G16 electronic invoicing, G20 regulatory reports.
