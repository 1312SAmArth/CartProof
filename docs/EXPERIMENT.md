# How many checkout checks can we avoid?

## Hypothesis and protocol

A projection can fail when a coupon is rejected, a listing sells out, or a merchant changes price. We can verify in order of best possible payable amount and stop once no pending offer could improve the outcome.

The [fixed challenge set](../src/benchmark.js) contains 40 synthetic queries over five variants. Each expected listing ID and rupee total was specified by hand independently of the pricing engine. The labels are developer-authored, with no external annotator or held-out collection. There are 23 deals, 8 no-deal outcomes and 9 clarifications. The reference label uses a question mark for clarification and null for no deal. An exact match requires both ID and total for a deal, or the correct abstention type.

Three strategies share the same parser, delivery filter and tie order. Sticker ranks the advertised item price. Projected offers adds discounts and fees without probing checkout. Adaptive checks candidates in order of their lowest possible total and verifies the final result. The baselines make predictions for evaluation only. The demo never presents an unchecked baseline prediction as a verified deal.

| Offline strategy | Exact outcomes | Tool calls | Listing probes |
| --- | ---: | ---: | ---: |
| Sticker price | 15 / 40 | 40 | 0 |
| Projected offers | 22 / 40 | 71 | 0 |
| Adaptive checkout | 40 / 40 | 155 | 44 |

The exhaustive cross-check independently visits every on-time listing using the same quote arithmetic. It matched 40/40 with 211 tool calls and 100 listing probes. Adaptive avoided 56 of those 100 probes. Each search, compare, checkout and finish counts as one tool call. A checkout of three IDs counts as one call and three probes. Adaptive uses one ID per checkout.

**Example labels.** For Orbit Mini all three listings cost ₹1,500 with no discounts. E1 and E2 arrive tomorrow, so E1 wins by ID. Under ₹1,500 excludes all three. On Nova 12 128 GB, B3 sells out and B2 costs ₹22,999 + ₹49 = ₹23,048. Its cashback cannot meet a ₹23,047 limit. A request for Nova 12 Pro 128 GB requires clarification because it is a different model.

These cases intentionally include failed codes, stock changes, repricing, near-miss variants and tight boundaries. They provide regression evidence within this controlled setting. They do not measure real retailer coverage, latency, token savings or general shopping accuracy. No live language model was used for these results. The separate model runner keeps failures in its denominator.

## Why the bound works

A subtle failure occurs when a higher price unlocks a discount. An item listed at ₹999 can rise to ₹1,000 and activate an ₹800 coupon. Its payable amount drops to ₹200. Stopping based on the original ₹999 projection would lose a valid deal.

For each allowed combination, find the smallest base price where it can apply. Start at the listed price if decreases are impossible, or zero if the feed allows markdowns. For a coupon, raise the base to its minimum spend and subtract the coupon, clamping at zero. If a card can combine, raise the net amount to the card minimum before computing its capped percentage discount. Repeat with no coupon. Include all fixed fees.

Within a combination, the payable amount cannot decrease as the base rises because the discount grows by at most ₹1 per ₹1 increase. The lowest of these candidate amounts bounds every checkout total. Rejection and stock loss only remove options. With fixed delivery days and ID, sorting by (floor, days, ID) is safe. Stop when the next tuple cannot beat the winner or exceeds the budget.

This depends on a precise feed contract. A new coupon, changed shipping fee, or faster delivery invalidates the old certificate. With untrusted changes, refresh the offer set and run exhaustive verification.

## Reproduce and extend

Run `node evaluate.js --json` to reproduce [results.json](results.json). Use the same order as the strategies array for each row’s predictions, exact flags and tool counts. Run `node --test` for the seeded comparison on 10,000 additional generated catalogs. The random test checks that the fast policy agrees with exhaustive verification and the bound never exceeds an observed total. Both policies share the pricing function, so this test cannot independently prove the pricing function is correct. The hand labels and focused arithmetic tests cover that gap in part.

A next experiment would freeze a separate collection of consented, time-stamped checkout observations, label them independently and run the offline controller and two tool-capable models on identical requests. Measure exact outcomes, invalid-call rate, unnecessary probes, latency and cost per correct outcome. Run each model more than once. Report provider failures in the denominator.
