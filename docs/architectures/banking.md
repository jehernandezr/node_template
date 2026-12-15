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
- **Account.** The contract: number, holders, branch, state (`Active`, `Inactive`, `Blocked`, `Seized`, `Closed`) and the exemption from the financial transactions tax (GMF, the 4×1000) on withdrawals up to 350 UVT a month. Since Law 2277 of 2022 the exemption no longer needs one marked account and can be spread across the holder's accounts through the system the financial entities share; until that system runs, the marked account applies.
- **Ledger accounts.** Each account has ledger accounts for the available balance, holds (pending card authorizations, judicial seizures), overdraft and accrued interest. The balance a customer sees is computed from them.
- **General ledger.** Every ledger account rolls up to an account of the CUIF, the chart the Superintendencia Financiera requires for supervision (10 digits since External Circular 010 of 2026), so the bank's books are a projection of the same journal (G5).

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

| Rail     | What it is                                                                                                                                                                                                                                                                            | What the bank builds                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Internal | Between two accounts of the bank                                                                                                                                                                                                                                                      | One ledger entry, or the cross-shard saga                                                                      |
| Bre-B    | The central bank's 24/7 instant payments, addressed by keys or QR codes and settled one by one at the central bank; in full operation since October 6, 2025                                                                                                                           | Integration with an instant payment system operator, keys, sending and receiving, returns; see [Bre-B](#bre-b) |
| ACH      | Batch clearing between entities, run by ACH Colombia (owned by the banks) and by CENIT, the central bank's ACH, which clears in five cycles each banking day and settles each cycle's net positions in the entities' deposit accounts at the central bank; returns carry reason codes | Outgoing files per cycle, incoming credits and returns, exchanged over the operator's channel (G7)             |
| PSE      | ACH Colombia's online debit button, offered to merchants through payment gateways: the payer picks the bank, signs in at the bank's own channel and approves the debit                                                                                                                | The bank as the payer's bank: authenticate the customer, debit the account, answer the operator                |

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

## Bre-B

What follows comes from the central bank's public rules: Regulatory Circular DSP-465 and its annexes, the DICE rules (DSP-470), the MOL rules (DSP-471) and the central bank's working paper of March 2026. The message catalog, field names and error codes are in the DICE and MOL technical specification documents, which the central bank sends only to the payment system operators when they join. Each operator's rulebook and contract with its participants is private too. The adapter is built from those documents once the bank signs with an operator.

### Who connects to whom

```mermaid
flowchart LR
  BANK["Bank (participant)"] -- "operator's API" --> SYS["Instant payment system (SPBVI): federated directory and processing"]
  SYS -- "REST, JSON" --> DICE["DICE: centralized key directory"]
  SYS -- "REST, JSON, ISO 20022" --> MOL["MOL: gross settlement"]
  MOL --> CUD["Bank's deposit account at the central bank (CUD)"]
```

- The bank does not connect to the central bank's modules. It joins one or more instant payment systems (SPBVIs): Transfiya, Redeban's Entrecuentas, Credibanco, Servibanca and Visionamos run today, and Gou Payments and the central bank's Drixi are expected in 2026. Each operator certifies its participants before production.
- Each system keeps a federated directory of its participants' keys and syncs it with the DICE. A key held in the same system resolves there; a key in another system resolves through the DICE.
- Systems talk to the MOL and to each other with ISO 20022 over REST with JSON. Between the bank and its operator the operator's own format may be used, as long as it carries the timestamps. The one message the public rules name is `pacs.028`, the status query.
- The MOL settles each order gross and in real time from the deposit account the bank links to it. A bank without its own deposit account settles as an indirect participant through a direct participant's account.

### Payment flow

1. The sender's bank resolves the key and shows the beneficiary's masked name before the customer confirms. Resolution takes at most 5 seconds for 99.5% of requests and times out at 10 seconds.
2. The sender's bank holds the funds in the customer's account and sends the order to its system, which applies its risk controls.
3. The MOL checks both banks' deposit accounts and reserves the funds in the sender's bank account. An order without enough funds there is rejected.
4. The receiving system and the receiving bank check the beneficiary's account and confirm.
5. The sending system declares the order accepted. From that moment it is final and irrevocable (Decree 2555 of 2010, article 2.17.2.1.17).
6. The MOL settles and confirms to both systems. Only then do the banks post the debit and the credit to their customers' accounts.

- An order is a single debit from one account to one or more credits, started with a key or a QR code, at any day and hour. It is capped at 1,000 UVB (Basic Value Units). A bank may set lower limits only if they match its limits for other transfers, and it must tell the customer that the limit is its own.
- The whole flow must finish within 20 seconds for 99.5% of the orders, measured weekly. The flow timeout is 45 seconds. On a timeout the operator and the bank query the MOL with `pacs.028` and tell the customer at once that the payment could not be completed.
- Every system clock syncs with the legal time service of the national metrology institute (INM). Each message keeps the timestamps of the previous one and adds its own.
- Liquidity sits in the deposit account linked to the MOL. The bank sets an allocation amount, a number of top-ups from 0 to 9 for the hours the deposit account system is closed, and a consumption alert. The MOL sweeps to that amount at 6:00 and 20:10 on the days the deposit account system runs.

The `transfers` saga maps onto this flow: `Held` is step 2, `Sent` covers steps 3 to 5, and `Settled` is step 6, which posts the hold.

### Keys

| Key type        | Format                                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Identity number | Up to 18 alphanumeric characters, no dots, dashes or spaces; the same number cannot be registered twice under another document type |
| Mobile number   | 10 digits starting with 3, no country code                                                                                          |
| Email           | Up to 30 characters before the `@` and 61 after                                                                                     |
| Alphanumeric    | `@` plus 5 to 20 letters or digits, generated by the bank from the customer's data; no spaces or accented letters                   |
| Merchant code   | 10 digits starting with `00`, assigned by the acquirer; only for merchants                                                          |

- An account can have several keys, and a key points to exactly one account. A key is unique in the DICE. Keys with letters are case-insensitive, and the customer cannot edit their content.
- The customer registers keys after authentication and consent to the processing of their data. The bank may assign an alphanumeric key itself only to natural persons who are not merchants, and only when it opens or reactivates an account or first joins a system. Keys are not needed to send money.
- Key operations are registration, change, cancellation, portability to another bank, blocking, reactivation and lookup. Payments to a key must work within two hours of a successful registration, change, port or reactivation.
- The bank must block a key on fraud or impersonation risk. It may block a key when the account is inactive or blocked. It may cancel a key only when the account closes, when the holder dies or is liquidated, or when inactivity lasts six more months. If the customer changes a piece of data used as a key, the key must be changed too.
- The directory record holds the key, the holder's document, names (40 characters each) or company name (140), the issuing bank, the account type (savings, checking or one of the low-value deposits), the receiving system and the beneficiary category: person, merchant, entity or government. Directories keep the history of every change, cancelled keys included.

### Customer experience

- The Bre-B Zone is reached from the first screen after sign-in. It offers payments by key and by QR code, key management, the transaction history and complaints.
- The customer types only the key or scans the code, plus the amount and the payment reference when they apply.
- Before confirming, the customer sees the masked name and the unmasked trade name, such as `AnXXXa PXXez` or a company's masked name followed by its trade name. The bank stores nothing from key resolution beyond the fields it shows.
- After the payment the customer gets a downloadable receipt.
- Failures are reported at once and say, at least, that the operation could not be processed.

### Returns and reversals

Every return is a new instant payment that references the original. The history shows its status, either in progress or finished.

| Procedure                   | Rule                                                                                                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Return asked by the sender  | Within 30 calendar days: wrong beneficiary, wrong amount or a duplicate. The beneficiary has 5 calendar days to accept. A full or partial return is voluntary for the beneficiary         |
| Return by the beneficiary   | Within 30 calendar days, full or partial, for an unknown sender, a wrong amount or a duplicate                                                                                            |
| Fraud                       | Investigation of at most 10 calendar days. Once fraud is confirmed, the receiving bank returns the funds within 2 business days. It checks the balance once, so the return can be partial |
| Technology failure          | Investigation of at most 10 calendar days. The party at fault covers what the beneficiary's account cannot, the next business day                                                         |
| Reversal (online purchases) | Within 5 business days of learning the cause: fraud, an unrequested operation, or a product not received, wrong or defective; follows Law 1480 of 2011 and Decree 587 of 2016             |

### Operations

- Daily reconciliation runs every day of the week for all transactions, whatever their status, through the operator's query with date and time filters. Adjustments between banks are transfers in the deposit account system with transaction code 11166.
- A bank outage that stops key operations or key resolution for 20 minutes is reported to the operator, and through it to the central bank and the other systems. Planned changes that may interrupt service are announced 8 calendar days ahead.
- Each system must reach 99.8% monthly availability. Accounting closes and reconciliation cycles must never stop instant payments.
- In the template, Bre-B is one `rails` adapter (G7) against the operator's API, with the 10 and 45 second timeouts as its resilience policy. The returns are their own sagas in `transfers`, and the receipt is a PDF in G1 storage.

## ACH and PSE

CENIT's rules are public: Operating and Services Circular DSP-152 and its operating manual (February 2025). The technical specification manual with the file layout, and the reason code lists, are separate documents of the central bank. ACH Colombia's own rules for its ACH and for PSE are not published; they come with the contract.

- CENIT clears in five cycles each banking day and is closed on weekends and holidays: 7:30 to 10:30, 11:00 to 13:00, 13:30 to 15:00, 15:30 to 17:15 and 17:45 to 18:45. Output files of the last cycle are placed by 19:15. A file sent outside the window waits for the next cycle.
- Entries follow the NACHA classes `PPD`, `CCD` and `CTX`, as credits or debits. A debit needs a prenotification first, and the receiving bank must validate it; a credit prenotification is optional.
- The receiving bank credits or debits its customer within the next cycle, respecting the value date. A return for a valid reason goes in the next cycle with the same value date. A return caused by the customer's rejection can be sent up to 15 calendar days after the entry. A return can itself be returned once, by the second cycle of the next banking day.
- Each cycle settles net positions in the banks' deposit accounts. When a bank lacks funds, an algorithm pulls its entries by priority: in cycles 1 to 3 they move to the next cycle, and in cycles 4 and 5 they are rejected. Output files stay available for two months.
- In the template, CENIT and ACH Colombia are `rails` adapters that build a file per cycle, collect the output and return files after each cycle, and post the cycle's net result to the clearing ledger account. The cycle calendar is a versioned table, since holidays change by year.

## Reconciliation

- Every day `reconciliation` loads each rail's settlement report and the central bank account statement (G7) and matches them against the clearing ledger accounts (G8).
- Matches close the clearing postings; differences become exceptions with an owner, an age and the action taken, worked from the backoffice.
- The clearing accounts must reach zero per cycle; a residue blocks the period close.

## Regulation and operations

- Rules from the Superintendencia Financiera: the CUIF chart, the reporting formats, SARLAFT for money laundering risk, and the unseizable limit for savings of natural persons, which it sets each year from October 1 and which applies to the sum of the person's savings balances.
- An account with no deposits, withdrawals or transfers for the legal term (three years) and a balance up to 322 UVR is abandoned under Law 1777 of 2016, and its balance moves to the fund ICETEX manages, while the holder keeps the right to claim it; a job marks and transfers them. Inactivity after six months is a separate state that only changes how the account is served.
- Deposits are covered by the public deposit insurance fund (Fogafin), which the statements state.
- Customer data stays in Colombia (one region); documents and identity numbers use field-level encryption with KMS keys (G25).
- Every operation is audited with the actor, the device and the `traceId`; staff actions on a customer's account need maker-checker (G9).
- Reports (G20): Superintendencia formats, UIAF reports, and the DIAN exogenous information on interest, withholdings and GMF.
- The nightly batch (interest, fees, statements, reconciliation) runs as long jobs (G11) that restart from the last account processed.

## What the template must add for this system

G1, G3, G4, G5, G7, G8, G9, G10, G11, G13, G17, G20, G23, G25.
