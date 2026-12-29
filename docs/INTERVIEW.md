# One-minute CartProof walkthrough

**0–15 seconds · Open the demo**

“I need these exact headphones under ₹8,000 with HDFC, delivered within four days. These are simulated quotes. EchoMart looks cheapest at ₹6,390, but watch what happens when we check the code.”

**15–30 seconds · Point to Agent activity and the receipt**

“BEAT20 fails and EchoMart returns to ₹7,990. PixelCart starts at ₹8,299. The coupon removes ₹500, HDFC takes another ₹779 after rounding, and delivery adds ₹30. I pay ₹7,050 now, saving ₹940.”

**30–45 seconds · Open Tool calls, then Replay**

“Only two stores needed checking. The other three cost at least ₹7,198 under their stated terms. The verifier blocks a decision while another listing could win. I can export the quotes and replay every accepted call offline.”

**45–60 seconds · Open Eval lab**

“Adaptive checkout matched 40 hand-labelled cases using 44 probes. Exhaustive verification needed 100. Those are synthetic policy results. A model can drive the same tools, and its results are measured separately.”

**If there is time**, switch to ICICI and show AudioBay at ₹6,998 with ₹800 paid later. Then change EchoMart's rejection to false in Catalog and watch it win at ₹6,390 with one check.

**Likely follow-up** — What can break early stopping? A lower fee or new discount can invalidate a price floor. A live integration needs explicit guarantees, fresh evidence and a way to withhold a decision when verification fails.
