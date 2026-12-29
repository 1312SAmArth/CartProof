# Showing CartProof to Save8

## 60-second walkthrough

**0–15 seconds.** Open dist/index.html. “I wanted to answer a specific shopping question. If the best advertised coupon fails, how do we find the cheapest valid checkout without checking every store?”

**15–30 seconds.** Point to Agent activity and the receipt. “EchoMart shows ₹6,390. Its code fails, making it ₹7,990. PixelCart combines a ₹500 coupon with a card discount, then adds delivery. It comes to ₹7,050, saving ₹940 over the original store at checkout.”

**30–45 seconds.** Open Tool calls. “The controller sees the failed code only after calling checkout. For the other three stores, even the best valid price is ₹7,198 or more. We can stop after checking two. The verifier blocks an answer if an unchecked store could still win.”

**45–60 seconds.** Open Eval lab. “On 28 synthetic cases, my adaptive policy matched the full search with 38 checks instead of 83. I also tested 10,000 generated catalogs for agreement. The language model can drive these tools through a separate backend. These numbers measure the deterministic policy.”

## Questions to prepare for

**Why use an LLM when the algorithm is cheaper?**

For the fixed catalog, the algorithm is the default. It is predictable and already solves the routing problem. The model is an experimental controller. It is worth deploying only if a measured gain on harder tasks justifies the additional latency and cost. A useful next test would include messy merchant terms and multi-turn requests.

**What could break the stopping rule?**

If merchants add a hidden discount, lower delivery fees or change ETA, the bound may stop being valid. Mark possible price drops explicitly and refresh changed terms before comparing again. When the terms are uncertain, check all offers.

**What does the benchmark miss?**

The cases are synthetic, controlled, and written alongside the code. The randomized test shares the same pricing implementation on both sides. A stronger follow-up is a separately labelled, unseen set of real checkout snapshots, collected with permission and no account data.

## Application description

CartProof is a tool-using shopping agent that recovers from failed coupons, compares eligible card offers and shows the amount payable today. An adaptive verification policy matched exhaustive search on 28 synthetic cases using 54% fewer simulated checkout checks. The project includes a model adapter, an interactive trace and a reproducible evaluation suite.

## Before presenting

Run the example, change one fixture and predict what will happen. Try changing EchoMart’s checkout rejection to false. It should win at ₹6,390 after a single check. Be ready to explain what you tested yourself, where coding assistance was used and how the controller differs from the verifier. Describe provider performance only after running and recording an actual model experiment.
