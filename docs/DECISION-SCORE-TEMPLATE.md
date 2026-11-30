# Decision record: template 3, score (row 5.1d)

> **Status: ANSWERED 2026-11-30. Awaiting the owner.** Prototype. Synthetic data only. Not for clinical use.
> This record names no score, no item, no weight, no formula, no band and no cut-off. None is suggested or implied. Any such content comes from a named local clinician owner (CCIS-REQ-008, CCIS-REQ-029), never from Claude or any language model.

## Why a decision is needed
Template 1 (threshold, 5.1b) and template 2 (trend, 5.1c3) need no formula. A score does: how items are combined is a clinical choice. Facts as of 2026-11-30:
- The operator whitelist (`ccis-exec.js`, `ccis-sdk-analytics.js`) has `add`, `sub`, `min`, `max`, `count`, `select` and `coalesce`, but **no multiply**. A weighted sum cannot be written today.
- A `quantity` parameter (A-014) can carry a clinician-supplied number with units and an allowed range, and arrives disabled.
- An unweighted count of listed items is expressible now with `count`.

## Options (all open)
| | Option | Needs | Engine change |
|---|--------|-------|---------------|
| A | Item count, no weights: how many declared items hold a stated state | Nothing beyond the count | None |
| B | Weighted sum; each weight is a disabled `quantity` parameter | New operator `mul`: CHANGELOG amendment, validator typing, executor arity, refusal, test. One operator per row | Yes |
| C | Clinician-supplied table (item to points) as a parameter | New parameter kind; larger, split first | Yes |
| D | No score template in 0.1.0; scores wait for the clinician owner's first real package | Nothing | None |

## Rules that hold for every option
- **Unknown stays unknown.** An absent, unknown, not collected, not applicable or entered-in-error item is never counted as zero and never as "not present". Whether it makes the whole total `indeterminate` is question 3.
- **Output states:** `parameter-not-enabled` (any needed weight or table not supplied and enabled), `indeterminate`, `not-applicable`.
- **Nothing ships enabled and no value ships.** Weights, points and any cut-off arrive disabled and unset.
- **Prohibited reading, to appear in the interpretation:** do not read a total as a risk, grade, severity, diagnosis, recommendation, alert or order.
- **No evidence claimed** until a review (ED-2) is done.

## Questions for the owner (REQ-008)
1. Which option: A, B, C or D?
2. Who is the named clinician owner who supplies any weights or points and reviews the wording (ED-2)?
3. If A or B: may an unknown item make the whole total `indeterminate`? (A default, not a decision: yes.)

## What happens next
- On an answer, row 5.1d2 is written (`LOCKED` until you say so), one option only. If the answer is B, a `mul` operator row comes first.
- Until then no code, schema, validator, executor or package changes.

## Owner answer (2026-11-30)
- **Option D.** No score template in 0.1.0.
- **Clinician owner: Avinash** (supplies any future weights or points; reviews wording, ED-2).
- Question 3 does not apply under D.
- **Future idea (not decided, not built):** a score package could default each item to weight 1, or let the package creator set the weight. Revisit when the first real score package is written; if creator weights are allowed, the `mul` operator row (option B) comes first.
