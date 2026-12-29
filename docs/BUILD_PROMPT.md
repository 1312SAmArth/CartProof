# CartProof · implementation brief

Build a working, auditable shopping agent for an Indian checkout. A shopper needs one exact product, within a hard amount payable now, using an optional bank card and a delivery deadline. Answer with an offer, a clarification, or no verified deal. Do not place orders.

## Approach

1. Encode offers as validated data. Give each variant an exact identity. Label synthetic listings, never claim current retailer coverage, and allow replacement with user-collected quotes.
2. Expose a small set of tools for resolving the request, comparing eligible offers, probing checkout and committing a verified decision. Implement a bounded LLM function-calling loop and a deterministic offline policy using the same tools. Let the agent revise its decision from observations. Suppress unsupported recommendations. Do not expose private reasoning or secrets.
3. Enumerate coupon and card combinations in integer INR. Apply caps and minimums in the right order. Add fees. Separate later cashback. Handle rejected codes, stock changes and repricing. Break ties by shipping speed then stable ID. Preserve evidence in an exportable trace.
4. Show the result, arithmetic, failed alternatives, trace and editable constraints in a responsive interface. Make the default case a reversal at checkout. Let a reviewer replay the decision without credentials.
5. Compare three strategies on independently labelled examples. Include abstentions, tight boundaries, adversarial variants, changes at checkout and valid easy controls. Report exact matches and tool usage. Keep policy benchmarks distinct from LLM results. Add automated regression tests, model failure tests, an experiment runner and CI.
6. Deliver a portable demo, a runnable source project and a short interview script. Document data provenance, the paper-to-code connection, real-world limitations and how to add a live provider.

Success means a stranger can reproduce the price to the rupee, change a constraint, inspect the evidence and rerun the experiment without reading the implementation.
