# Bank core

A Colombian bank holds deposit accounts for natural and legal persons, keeps their balances in a double-entry ledger, moves money inside the bank and to other entities through Bre-B, ACH and PSE, and reconciles every movement against the settlement systems and its own account at the central bank.

Gap ids (G1 to G25) refer to [README.md](README.md).

## Account hierarchy

```mermaid
flowchart TB
  BANK["Bank (tenant)"] --> BR["Branch and channel"]
  CUST["Customer: natural or legal person"] --> REL["Relationship: holder, co-holder, authorized signer, legal representative"]
  REL --> ACC["Account: the contract of a product"]
  PROD["Product: savings, checking, term deposit"] --> ACC
  BR --> ACC
  ACC --> SUB["Ledger accounts: available, held, overdraft, accrued interest"]
  SUB -. "roll up to" .-> GL["General ledger in the CUIF chart"]
```

- **Customer.** A natural person (identity document, verified identity, PEP status) or a legal person (NIT, legal representatives, shareholders down to the final beneficiaries). One customer has many accounts; one account can have several holders, each with a role.
- **Product.** Defines the rates, fees, limits and rules: savings, checking, term deposits (CDT). Loans and cards are separate cores that post to the same ledger.
- **Account.** The contract: number, holders, branch, state (`Active`, `Inactive`, `Blocked`, `Seized`, `Closed`) and whether it is the holder's account exempt from the financial transactions tax (GMF, the 4×1000), which covers withdrawals up to 350 UVT a month.
- **Ledger accounts.** Each account has ledger accounts for the available balance, holds (pending card authorizations, judicial seizures), overdraft and accrued interest. The balance a customer sees is computed from them.
- **General ledger.** Every ledger account rolls up to an account of the CUIF, the chart the Superintendencia Financiera requires for supervision, so the bank's books are a projection of the same journal (G5).

## Services

| Service          | Owns                                                                                                                  | Built on                                  |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `identity`       | Customers and staff as separate audiences (G13), MFA and passkeys, devices, step-up before a transfer                 | Template service (step-up already exists) |
| `customers`      | Person and company records, identity verification, relationships, screening results, documents                        | G17, G1, G25 for field encryption         |
| `accounts`       | Products, accounts, holders, states, limits                                                                           | New service                               |
| `ledger`         | The journal, ledger accounts, balances, holds, period close                                                           | `@platform/ledger` (G5), G4               |
| `transfers`      | Internal transfers and Bre-B, ACH and PSE orders with their state machines                                            | Sagas, G9                                 |
| `rails`          | One adapter per settlement system: Bre-B, ACH Colombia, CENIT, PSE; messages, files, certificates, windows            | G7                                        |
| `reconciliation` | Daily matching of the journal against every rail's settlement report and the central bank account statement           | G8                                        |
| `compliance`     | Transaction monitoring (SARLAFT), suspicious operation reports to the UIAF, list screening                            | G17, G20                                  |
| `interest`       | Daily interest accrual, monthly payment, fees, GMF and withholding at source on financial returns                     | G4, G11 for the nightly batch             |
| `statements`     | Monthly statements and certificates (tax, balances) as PDF in immutable storage                                       | G1, G10                                   |
| `notifications`  | Movement alerts by email, in-app and push (G23); the customer's balance on screen through the user's real-time stream | Template service and `@platform/realtime` |
| `reports`        | Regulatory and management reports                                                                                     | Template service, G20                     |

## The ledger

- An entry is a set of postings that sum to zero per currency. It is appended, never updated; a mistake is fixed with a reversal entry that points to the original.
- A posting carries the ledger account, the amount (G4), the value date, the booking date, the operation that caused it and the `traceId`.
- The balance per ledger account is updated in the same transaction as its postings, with the optimistic version `OptimisticWriter` already provides, so two debits never take the available balance below its limit.
- `ledger` routes by account with `KeyedDatabaseSet`. A transfer between accounts on different shards is a saga: hold on the source, credit the destination, post the hold; the compensation releases the hold.
- Closed months are archived to S3 Object Lock (G10). A per-account hash chain over the entries is optional; the bank's controls rely on the append-only journal, the audit log and the daily reconciliation.

## Moving money

| Rail     | What it is                                                                                                                                                                                                                                                                              | What the bank builds                                                                                                                                    |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Internal | Between two accounts of the bank                                                                                                                                                                                                                                                        | One ledger entry, or the cross-shard saga                                                                                                               |
| Bre-B    | The instant payments ecosystem of Colombia's central bank, 24/7: payments addressed by keys (mobile number, identity document, email, alphanumeric key, merchant code) through a centralized key directory, cleared and settled in its instant payments system, with ISO 20022 messages | Key registration for customers, directory lookups, sending and receiving payments with second-level timeouts, a status query for the doubtful ones (G7) |
| ACH      | Batch clearing between entities in cycles on business days, run by ACH Colombia and by CENIT, the central bank's ACH; returns carry reason codes                                                                                                                                        | Outgoing files per cycle, incoming credits and returns, exchanged over the operator's channel (G7)                                                      |
| PSE      | ACH Colombia's online debit button for merchants: the payer picks the bank, signs in at the bank and approves the debit                                                                                                                                                                 | The bank as the payer's bank: authenticate the customer, debit the account, answer the operator                                                         |

Settlement between entities happens in their deposit accounts at the central bank, so every rail ends in a clearing ledger account that must be reconciled against that statement.

A transfer to another entity is a saga in `transfers`:

```mermaid
stateDiagram-v2
  [*] --> Requested
  Requested --> PendingApproval: above the user's limit (G9)
  PendingApproval --> Held: approved
  Requested --> Held: funds held in the ledger
  Held --> Sent: the rail accepted it
  Sent --> Settled: settlement confirmed
  Sent --> Unknown: timeout
  Unknown --> Settled: status query
  Unknown --> Returned: status query
  Sent --> Returned: rejected or returned
  Returned --> [*]: hold released, customer told
  Settled --> [*]: hold posted to the clearing account
```

- An `Idempotency-Key` on the request (G3) and the rail's own reference on the order make a retry safe end to end.
- An `Unknown` order is never sent again; the rail adapter asks for its status until it is final, and reconciliation catches what is left.
- Screening and the monitoring rules (G17) run before the hold; a hit stops the saga in manual intervention for a compliance officer, which the saga engine already supports.

## Reconciliation

- Every day `reconciliation` loads each rail's settlement report and the central bank account statement (G7) and matches them against the clearing ledger accounts (G8).
- Matches close the clearing postings; differences become exceptions with an owner, an age and the action taken, worked from the backoffice.
- The clearing accounts must reach zero per cycle; a residue blocks the period close.

## Regulation and operations

- Rules from the Superintendencia Financiera: the CUIF chart, the reporting formats, SARLAFT for money laundering risk, and the limits on seizing deposits of natural persons that it updates each year.
- Inactive accounts follow the law that moves small dormant balances to a fund managed by ICETEX after the legal term; a job marks and transfers them.
- Deposits are covered by the public deposit insurance fund (Fogafin), which the statements state.
- Customer data stays in Colombia (one region); documents and identity numbers use field-level encryption with KMS keys (G25).
- Every operation is audited with the actor, the device and the `traceId`; staff actions on a customer's account need maker-checker (G9).
- Reports (G20): Superintendencia formats, UIAF reports, and the DIAN exogenous information on interest, withholdings and GMF.
- The nightly batch (interest, fees, statements, reconciliation) runs as long jobs (G11) that restart from the last account processed.

## What the template must add for this system

G1, G3, G4, G5, G7, G8, G9, G10, G11, G13, G17, G20, G23, G25.
