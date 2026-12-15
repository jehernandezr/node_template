# Accounting for companies and natural persons

One product with two audiences: companies, and natural persons who must keep books, that keep their accounting under the Colombian rules; and natural persons who track their income, expenses, assets and debts and prepare their income tax return.

Gap ids (G1 to G25) refer to [README.md](README.md).

## The rules it follows

| Area                 | Companies                                                                                                                                                                                 | Natural persons                                                                                                                                                                                                         |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework            | Accounting standards adopted in Colombia (Decree 2420 of 2015): group 1 full IFRS, group 2 IFRS for SMEs, group 3 simplified accounting for micro-enterprises, which may opt into group 2 | No framework unless they are merchants who must keep books                                                                                                                                                              |
| Chart of accounts    | The PUC structure (classes 1 to 9 of Decree 2650 of 1993) as the common base, with the company's own sub-accounts and its mapping to the IFRS statements                                  | A simple chart: income by type, expenses by category, assets and debts                                                                                                                                                  |
| Taxes                | VAT, withholding at source (income, VAT and ICA), municipal ICA, income tax, and the simple taxation regime (RST) when the company chose it                                               | Income tax (form 210) by schedules: the general schedule (labor, capital and non-labor income), pensions, and dividends, which since Law 2277 of 2022 add to the general schedule's base; withholdings that others made |
| Electronic documents | Electronic invoice, credit and debit notes, the support document for purchases from sellers not obliged to invoice, electronic payroll (G16)                                              | Received invoices, as support of costs and deductions                                                                                                                                                                   |
| Reports              | Financial statements with notes, trial balance, journal and general ledger books, exogenous information, tax return drafts (G20)                                                          | Net worth at December 31, income and expenses, the filing thresholds of the year in UVT, a draft of the return                                                                                                          |
| Retention            | Books and supports for ten years from the last entry (Law 962 of 2005, article 28), on paper or electronically under Law 527 of 1999 (G10)                                                | Supports for as long as the DIAN can review the return                                                                                                                                                                  |

## Tenants and books

- The tenant is the accounting firm or the company that subscribes. A firm manages many companies; each company is a **book** with its own chart, periods, functional currency and framework.
- A natural person signs up as a customer of the product (G13) and is a tenant of one person with a personal book. If they also keep books as a merchant, they have a company book too.
- Roles per book, as permissions in the access matrix: accountant, assistant, statutory auditor (revisor fiscal, read only with the audit trail) and owner, who approves and closes.

## Services

| Service      | Owns                                                                                                                                  | Built on                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `books`      | Books, charts of accounts, cost centers, third parties (NIT or identity document, with their tax attributes), periods                 | New service                          |
| `ledger`     | The journal, balances per account, third party and cost center, period close, and reopening with approval                             | `@platform/ledger` (G5), G4, G9      |
| `documents`  | Source documents: sales and purchase invoices, receipts, payroll, bank movements. Each one posts its entry through a posting template | G1, G16                              |
| `taxes`      | Tax rules by year, municipality and third party: VAT, withholdings, ICA; the tax calendar and its reminders by email and push (G23)   | G15, scheduled jobs                  |
| `banking`    | Bank statement import, categorization rules, bank reconciliation                                                                      | G7, G8                               |
| `einvoicing` | Issuing and receiving electronic documents through a DIAN technology provider, their status, and the XML and PDF sent to the buyer    | G16, G21                             |
| `statements` | Financial statements, books, exogenous information, the income tax draft of a person                                                  | G20, G11                             |
| `personal`   | The personal view: budgets, goals, debts, investments and the tax schedules                                                           | Reads `ledger`; G24 for categorizing |

## Posting

```mermaid
sequenceDiagram
  participant U as Accountant
  participant D as documents
  participant T as taxes
  participant L as ledger
  participant E as einvoicing
  U->>D: record a sales invoice (Idempotency-Key, G3)
  D->>T: VAT, withholdings and ICA for that third party
  D->>L: post the entry from the document's template
  L-->>D: entry id, balanced, in an open period
  D->>E: issue the electronic invoice
  E-->>D: CUFE and the DIAN validation
```

- A document posts through a template (accounts, sides, taxes), so nobody builds a sales entry by hand. Manual journal entries exist for adjustments and need approval above a threshold (G9).
- A posted document is never edited: it is voided with a reversing entry, plus a credit note when the DIAN requires one.
- A closed period refuses entries; reopening it is an approved action that is audited.
- A foreign currency entry keeps the original amount and the rate; the month-end difference in exchange is a job that posts it (G4).

## Bank reconciliation

- Statements arrive as files exported from each bank (G7); open finance APIs can replace them as banks offer them.
- Rules match movements to posted entries by amount, date window, reference and third party, propose entries for bank fees and GMF, and leave the rest as exceptions (G8).
- The reconciliation per bank account and month is part of the close.

## Natural persons

- Their accounts are bank accounts, cards, loans and investments; movements come from statements or are typed in.
- Categories map to the income tax schedules, so at year end the product checks the filing thresholds of that year and drafts the return: income per schedule, non-taxable income, costs and deductions with their limits, exempt income, withholdings received, net worth at December 31.
- Categorization by the AI module (G24) works over the person's own data, with the same tenant isolation as everything else, and the person confirms every suggestion.

## Close and reports

- Monthly close: depreciation, accruals, exchange differences, reconciliations done, trial balance balanced; then the period locks.
- Year end: closing entries to equity, financial statements with notes, and the exogenous information files in the formats the DIAN sets for that year (G20).
- Reports run as long jobs (G11) and their output is stored as files (G1) with legal retention (G10).

## What the template must add for this system

G1, G3, G4, G5, G7, G8, G9, G10, G11, G13, G15, G16, G20, G21, G23, G24.
