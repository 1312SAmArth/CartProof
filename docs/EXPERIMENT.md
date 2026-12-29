# How many checkout checks can we avoid?

## Hypothesis and protocol

A projection can fail when a coupon is rejected, a listing sells out, or a merchant changes price. We can verify in order of best possible payable amount and stop once no pending offer could improve the outcome.

The fixed challenge set has 28 hand-labelled searches over four synthetic variants. The labels include 18 deals, 6 no-deal outcomes and 4 clarifications. An exact match requires both store ID and total for a deal, or the correct abstention type. All four policies share the same parser, deadline filter and ordering. Sticker uses the displayed item price alone. Offers calculates discounts and fees without observing checkout changes. Exhaustive checks every on-time listing. Adaptive uses the lower bound.

| Policy | Exact outcomes | Listing checks |
| --- | ---: | ---: |
| Sticker | 6 / 28 | 0 |
| Offers | 11 / 28 | 0 |
| Exhaustive | 28 / 28 | 83 |
| Adaptive | 28 / 28 | 38 |

The adaptive policy avoided 45 of 83 simulated checks (54.2%). This counts listing checks, including any grouped in one call. It does not measure network latency, token savings or accuracy on a representative shopping population. The cases deliberately over-represent failures. Labels are developer-authored. No live LLM or retailer performance is implied.

## Why the bound works

A subtle failure occurs when a higher price unlocks a discount. An item listed at ₹999 can rise to ₹1,000 and activate an ₹800 coupon. Its payable amount drops to ₹200. Stopping based on the original ₹999 projection would lose a valid deal.

For each allowed combination, find the smallest base price where it can apply. Start at the listed price if decreases are impossible, or zero if the feed allows markdowns. For a coupon, raise the base to its minimum spend and subtract the coupon, clamping at zero. If a card can combine, raise the net amount to the card minimum before computing its capped percentage discount. Repeat with no coupon. Include all fixed fees.

Within a combination, the payable amount cannot decrease as the base rises because the discount grows by at most ₹1 per ₹1 increase. The lowest of these candidate amounts bounds every checkout total. Rejection and stock loss only remove options. With fixed delivery days and ID, sorting by (floor, days, ID) is safe. Stop when the next tuple cannot beat the winner or exceeds the budget.

This depends on a precise feed contract. A new coupon, changed shipping fee, or faster delivery invalidates the old certificate. With untrusted changes, refresh the offer set and run exhaustive verification.

## Reproduce and extend

Run `node evaluate.js --json` to reproduce results.json. Run `node --test` for the seeded comparison on 10,000 additional generated catalogs. The random test checks that the fast policy agrees with exhaustive verification and the bound never exceeds an observed total. Both policies share the pricing function, so this test cannot independently prove the pricing function is correct. The hand labels and focused arithmetic tests cover that gap in part.

A next experiment would freeze a separate collection of consented, time-stamped checkout observations, label them independently and run the offline controller and two tool-capable models on identical requests. Measure exact outcomes, invalid-call rate, unnecessary probes, latency and cost per correct outcome. Run each model more than once. Report provider failures in the denominator.
