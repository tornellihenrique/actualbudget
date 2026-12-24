# Instance notes

Context about this particular Actual instance — the things that aren't derivable
from the code. Day-to-day finance conventions (what categories mean, people,
rule style) live in the connector's notebook, inside the budget itself, so every
Claude client reads the same copy; this file covers the instance.

## Instance

- Sync server: Railway service `actualbudget`, project `remarkable-empathy`,
  region `sfo`, `https://actualbudget-production-c3bf.up.railway.app`. Password
  login, single user.
- Budget: one file, "Duarte Finances". Not end-to-end encrypted. Budget type is
  **tracking**. Amounts are budgeted 12 months ahead (Oct 2026 – Sep 2027)
  because the Balance Forecast report projects from them; they are monthly
  averages, not envelopes.
- MCP connector: Railway service `actual-mcp`,
  `https://actual-mcp-production-fff5.up.railway.app/mcp` (`fork/RUNBOOK.md` §4).

## Accounts

All on-budget, all synced through Actual's built-in Pluggy.ai provider:

- **Inter Checking**: the main account. Its Pluggy consent has to be renewed on
  meu.pluggy.ai by scanning a QR code from the Inter app, so it stops syncing
  whenever nobody does that.
- **Inter Credit Card**: Pluggy reports future installments, so Actual's
  balance only matches the bank's when future-dated transactions are included.
- **Itaú Card 1**, **Itaú Card 2**: credit cards.

Card bill payments are transfers from Inter Checking. The card side also
imports a "Pagamento recebido" credit, which duplicates the transfer unless
it is merged into it. Itaú reports every bill payment twice under different
ids, and with Actual's default `sync-reimport-deleted-<account>` = `true` the
next bank sync re-imports whatever was merged away. That synced pref is set to
`false` for both Itaú cards; do the same for any account that needs merges.

Pluggy's reported balance for a card is the used limit, which includes
purchases authorized in the last day or two that Open Finance hasn't delivered
yet. Compare the card balance with the open bills, never adjust a starting
balance to match the used limit.

## Categories

Portuguese names, grouped by area so the trend reports read well: Moradia,
Alimentação, Saúde, Transporte (includes the car financing), Casa e pessoal,
Assinaturas, Família, Impostos PJ (DAS, DARF, accountant only), Eventuais
(trips, equipment, leisure, card installments: lumpy spending kept out of the
cost-of-living curves), A receber, Trabalho, Outros; income group "Entradas"
with Faturamento PJ and Renda extra (never budgeted). The non-obvious ones (the
`A receber` receivable, which has carryover on; `Outros > Não faço ideia` as
the explicit unknown bucket) are explained in the notebook.

## Rules and automation

- Rules match on `notes contains <bank description fragment>`. Pluggy puts the
  bank description in notes and rarely sets a payee, which is why the
  notes/contains default patch exists. One rule per category, with an OR list
  of merchants.
- Schedules cover every bill the owner pays by hand (rent, health plan,
  energy, water, internet, both phone lines, accountant, DAS and DARF
  separately, car financing, both card bills as transfer schedules, and the
  boletos paid for Renata's family) plus expected income (two HTECH payments,
  two repayments from Renata's family). None auto-post. Actual only links a
  payment within two days of the expected date, so bills paid early or late
  stay unlinked until linked by hand; a daily scheduled Claude task does that
  for clear matches and pushes an alert about what is still open.
- The MCP connector talks to the API. Its daily job (06:00 BRT) exports a
  backup and runs bank sync.

## Month and cards

- The month runs from its first to its last day and money is what is in the bank:
  a card purchase leaves the bank when its bill is paid. `/month` is the start
  page and answers with how much the month ends, in two versions: at the recent
  pace (scheduled bills, card bills and the last months' spending per category)
  and following the budget. The margin is what held in 8 of 10 past months.
- The current month is expected to end at the recent pace. The months after it
  start from there and follow their budget, so what is over this month weighs on
  the balance once and is not repeated. The recent pace is still shown for them,
  without the one-offs their budget leaves out (trips, family loans).
- "Where the money went" ranks what was spent, by category or group, with refunds
  taken off. It leaves out card bill payments and other transfers, which the
  custom reports count under "Uncategorized & Off budget".
- A card's account balance holds every future installment, so it is never shown
  as a balance. The bill (fatura) is, by the month it is due.
- Closed bills use the total Pluggy reports. Open and future ones add up the
  purchases and installments already on the card. Pluggy's figures are refreshed
  by every bank sync, including the connector's daily one, and kept in the budget
  (`card-reported-<account>`), so they are there offline.
- Closing and due days are learned from the reported bills. When one is wrong,
  the gear on `/cards` sets it by hand, and the limit too.
- An account that used to bring something every few days and went quiet shows a
  notice: the bank connection has probably expired. Until it is renewed the month
  is missing purchases and payments.
- A payment on a card with no withdrawal from a bank account is listed as
  unmatched rather than counted as income.

## Reports

- Dashboard "Este mês" (the first page): the `bills-card` and
  `month-summary-card` widgets (fork patch, see `fork/PATCHES.md`), the month's
  income/spending/savings summary cards, spending vs budget, spending by
  group, the Balance Forecast (tracking-budget source, static range — the
  widget has no forward rolling window, so move it when budgeting new months),
  PJ taxes ÷ revenue, and a calendar.
- Dashboard "Tendências": custom reports with monthly curves per group.
- `bills-card` derives everything from schedules: each occurrence in the
  current month, matched to linked payments in a window halfway to the
  neighbouring occurrences; an unpaid occurrence before `next_date` counts as
  skipped and is hidden. Statuses reuse `getStatus` from
  `loot-core/src/shared/schedules.ts`, so they agree with the Schedules page.
- A schedule whose payee is a transfer to a card (a card bill) is left out of the
  list: the card's own bill takes its place, from the same data as `/cards`.
- `month-figure-card` shows one headline number (projected income, expenses or
  savings, or income received, spent or saved so far), picked from the card's
  context menu. It shares `monthSummary.ts` with the month summary, so
  "projected savings" matches the summary's "Projected for month end".
  Overspending leaves out rollover categories (A receber), as the budget page
  does.

## Working split

- Budget data (categorizing, rules, schedules, budgets, dashboards) is handled
  from claude.ai through the MCP connector; the notebook is the source of truth
  for those conventions.
- Code changes to this fork are made with Claude Code in this checkout. A
  claude.ai session that needs a code change should hand over a prompt rather
  than develop it there (PR #1 was the exception).

## Known issues

- `api/transaction-update` does not await its write (`loot-core/src/server/api.ts`).
  The connector works around it, and the one-line fix is worth sending upstream.
- `api/category-update` trims `name` unconditionally (`server/budget/app.ts`
  `updateCategory`), so a partial update without `name` throws. The connector
  sends the name along; an upstream fix is a one-liner.
- ActualQL reads only the first operator of a field object, so a date range
  written as one object with `$gte` and `$lte` silently drops the upper bound.
  Put each bound in its own entry of an `$and` array.
- The tracking Balance Forecast adds the current month's whole budget on top
  of a balance that already contains this month's actuals, so mid-month it
  runs high (`server/forecast/forecast-tracking-budget.ts`).
- Installments synced before the fix of 2026-12-23 keep the wrong dates in the
  budget: Inter's show every two months through 2028. The bills already place
  them right, from the original date in the bank data; the register doesn't until
  the rows are corrected.

## History

- 2026-10-09: catch-up after the user's vacation (bank sync last ran 2026-09-11).
  Synced 79 transactions; merged two duplicated card payments and linked a third
  as a transfer; linked seven paid-but-unlinked schedule payments (Algar, car
  financing, Cyta, DARF/DAS) and advanced their next dates; fixed the Santander
  and Trucks rules after the bank changed its descriptions; filed 33 UK-trip
  transactions under Viagem em família. Backups and an audit log of each change
  are in `~/.local/share/actual-claude/` on the dev machine.
- 2026-10-09 (claude.ai): Itaú Card 1 starting balance corrected (it had
  absorbed a purchase that synced later); `sync-reimport-deleted` turned off
  for both Itaú cards; categories regrouped; schedules completed; dashboards
  "Este mês" and "Tendências" built; PR #1 merged and deployed: `bills-card`,
  `month-summary-card`, MCP `get_budget`/`manage_budget`, fixes to
  `move_category`/`set_hidden` and `replace_section`.
- 2026-12-23: synced onto `v26.12.0`, moved development to Windows, and added the
  month and cards pages on top of a card billing model in the core. Until then a
  card was only an account with a large negative balance.
