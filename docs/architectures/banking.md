# Bank core

A Colombian bank holds deposit accounts for natural and legal persons, keeps their balances in a double-entry ledger, moves money inside the bank and to other banks through Bre-B, ACH and PSE, and reconciles every movement against the settlement systems.

Gap ids (G1 to G20) refer to [README.md](README.md).

## Account hierarchy

```mermaid
flowchart TB
  BANK["Bank (tenant)"] --> REG["Region and branch"]
  REG --> CUST["Customer: natural or legal person"]
  CUST --> REL["Relationship: holder, co-holder, authorized signer, legal representative"]
  CUST --> PROD["Product: savings, checking, CDT, credit line, card"]
  PROD --> ACC["Customer account (the contract)"]
  ACC --> SUB["Sub-ledgers: available, held, overdraft, interest accrued"]
  GL["General ledger: CUIF chart of accounts"] -. "aggregates" .-> SUB
```

- **Customer.** A natural person (document, KYC, PEP status) or a legal person (NIT, legal representatives, shareholders down to beneficial owners). One customer holds many products; one product can have several holders with their roles.
- **Product and account.** The product defines rates, fees, limits and the rules; the account is the contract with a number, its holders, its state (`Active`, `Inactive`, `Blocked`, `Embargoed`, `Closed`) and whether it is exempt from the 4×1000 tax (GMF).
- **Sub-ledgers.** Each account has ledger accounts for its available balance, its holds (pending card authorizations, embargoes), overdraft and accrued interest. The balance a customer sees is computed from them.
- **General ledger.** Every customer ledger account rolls up to an account of the CUIF chart that the Superfinanciera requires, so the bank's accounting is a projection of the same journal (G5).

## Services

| Service                    | Owns                                                                                                            | Built on                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `identity`                 | Customers and staff as separate audiences, strong MFA, devices, step-up for transfers                           | Template service, G13         |
| `customers`                | KYC, the person and company records, relationships, screening results                                           | G17, G1 for documents         |
| `accounts`                 | Products, accounts, holders, states, limits                                                                     | `crud` archetype              |
| `ledger`                   | The journal, ledger accounts, balances, holds, period close                                                     | `@platform/ledger` (G5), G4   |
| `transfers`                | Internal transfers, Bre-B, ACH and PSE orders and their state machines                                          | Sagas, G7, G9                 |
| `rails`                    | One adapter per settlement system: Bre-B, ACH Colombia, CENIT, the PSE button; files, mTLS, signatures, windows | `integration` archetype, G7   |
| `reconciliation`           | Daily matching of the journal against every rail's settlement report and against the central bank accounts      | G8                            |
| `compliance`               | Transaction monitoring (SARLAFT), unusual operation reports, list screening                                     | G17, G20                      |
| `interest`                 | Daily accrual and monthly capitalization, fees, GMF withholding                                                 | G4, G11 for the nightly batch |
| `statements`               | Monthly statements and certificates as PDF in immutable storage                                                 | G1, G10                       |
| `notifications`, `reports` | Movement alerts, regulatory and management reports                                                              | Template services, G20        |

## The ledger

- An entry is a set of postings that sum to zero per currency. It is appended, never updated; a mistake is fixed with a reversal entry that points to the original.
- Each posting carries the ledger account, the amount as `Decimal` (G4), the value date, the booking date, the transfer or operation that caused it and the `traceId`.
- Balances are kept per ledger account and day in the same transaction as the postings, with an optimistic version on the account, so a debit never takes the available balance below its limit even under concurrency.
- Each entry stores the hash of the previous one per ledger account; a nightly job verifies the chain, and closed months are exported to S3 Object Lock (G10).
- `ledger` shards by account with `KeyedDatabaseSet`. A transfer between two accounts on different shards is a saga: hold on the source, credit on the destination, settle the hold; the compensation releases the hold.

## Moving money

| Rail              | What it is                                                                                                | How the bank uses it                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Internal transfer | Between two accounts of the bank                                                                          | One ledger entry, or the cross-shard saga above                                                                        |
| Bre-B             | The central bank's instant payment system, 24/7, addressed by keys (phone, document, email, alphanumeric) | Real-time API with mTLS and signed messages; key directory lookups; seconds-level timeouts and a status query on doubt |
| ACH               | Batch clearing between banks in cycles during business days (ACH Colombia and CENIT)                      | Outgoing files generated per cycle, incoming files of credits and returns, SFTP or the operator's channel (G7)         |
| PSE               | ACH Colombia's online debit button used by merchants                                                      | The bank as the payer's bank: authenticate the customer, debit, answer the operator                                    |

A transfer to another bank is a saga in `transfers`:

```mermaid
stateDiagram-v2
  [*] --> Requested
  Requested --> PendingApproval: amount above the user's limit (G9)
  PendingApproval --> Held
  Requested --> Held: funds held in the ledger
  Held --> Sent: rail accepted
  Sent --> Settled: settlement confirmed
  Sent --> Unknown: timeout
  Unknown --> Settled: status query
  Unknown --> Returned: status query
  Sent --> Returned: rejected or returned
  Returned --> [*]: hold released, customer told
  Settled --> [*]: hold posted to the clearing account
```

- An `Idempotency-Key` on the request (G3) and the rail's own reference on the order make a retry safe end to end.
- An `Unknown` order is never retried blindly; the rail adapter asks for its status until it is final, and the reconciliation catches the rest.
- Screening (G17) and the transaction monitoring rules run before the hold; a hit stops the saga for a compliance officer.

## Reconciliation

- Every night `reconciliation` loads each rail's settlement report and the central bank account statement (G7), and matches them against the journal's clearing accounts (G8).
- Matches close the clearing postings; differences become exceptions with an owner, an age and the action taken, worked in the backoffice.
- The clearing accounts must reach zero per cycle; a residue blocks the period close.

## Compliance and operations

- Customer data in Colombia, one region; KMS keys per tenant and field-level encryption for documents and balances in exports.
- Every operation is audited with the actor, the device and the `traceId`; staff actions on customer accounts need maker-checker (G9).
- Regulatory reports (G20): the Superfinanciera formats, the UIAF reports, the DIAN exogenous information on interest and GMF.
- The nightly batch (interest, fees, statements, reconciliation) runs as long jobs (G11) with progress and restart from the last account processed.

## What the template must add for this system

G1 files, G2 payments (PSE as the payer's bank), G3 idempotency keys, G4 decimal, G5 ledger, G6 holds on funds, G7 partner integrations, G8 reconciliation, G9 approvals, G10 immutable records, G11 long jobs, G13 customer identity, G17 compliance screening, G20 regulatory reports.
