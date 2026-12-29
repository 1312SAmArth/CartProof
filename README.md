# CartProof

CartProof compares the amount due now for **one exact product variant**. It can recommend a verified listing, ask for clarification or report no verified deal. It has no order, payment or account tools. The included offers are synthetic. Verification checks a supplied quote snapshot. There is no live retailer coverage.

## Try it in a minute

Open **dist/index.html** in a modern browser. The portable build includes the offers, code, font and illustrations. It works offline. If you have a source-only checkout, run `node build.js` first.

1. The default is Sonic Arc Pro, Graphite, under ₹8,000 with HDFC within four days. EchoMart projects ₹7,990 − ₹1,600 = ₹6,390. Its BEAT20 code fails at checkout. The revised amount is ₹7,990.
2. **PixelCart wins at ₹7,050** with next-day delivery. SOUND500 takes ₹500 off ₹8,299. The remaining ₹7,799 clears the ₹7,500 bank threshold. Ten percent is ₹779.90, rounded down to ₹779 and below the ₹900 cap. Add ₹30 fees. The result saves ₹940 against EchoMart's revised amount.
3. Click **Details** for either store to inspect every payment combination. **Tool calls** shows what was available at each step. **Replay** rechecks the observations. Choose **Export trace**, then **Replay a trace file** at the bottom to recheck the same evidence in another copy of the demo.
4. Switch HDFC to ICICI. AudioBay wins at ₹6,998. Its ₹800 later cashback stays separate. Switch back and change the limit to **Under ₹7,050** to see no deal. **Up to ₹7,050** admits PixelCart.
5. In **Eval lab**, click **Run again**. Open **Ambiguous capacity** and choose 128 GB. **Catalog** accepts replacement quote JSON, including [the lamp example](examples/custom.json). Edits last until reload. Running a lab case restores the sample catalog after confirmation.

## Run locally

Use Node.js 24.2 or newer, with no package installation for the app, benchmark or Node tests. From the project folder run any of the following.

```sh
node build.js
node server.js
```

Open http://127.0.0.1:3030 and stop the server with Ctrl+C. You can also run these commands without the server.

```sh
node --test
node evaluate.js
node evaluate.js --json
node cli.js "Nova 12 128 GB under 23k with SBI within 3 days"
node cli.js --catalog=examples/custom.json "Desk Lamp Warm up to 1350 with SBI tomorrow"
node cli.js --full "headphones with HDFC"
node cli.js --replay=examples/trace.json
node cli.js --interactive < examples/session.jsonl
```

The npm equivalents include `npm test`, `npm run eval`, `npm run build` and `npm start`. To replay your own export, replace the file after `--replay=`. See [the sample transcript](examples/observations.jsonl) for expected interactive output. CI runs the tests, benchmark, build and evidence checks. Optional UI smoke testing uses Python with Playwright and Chromium. After building, run `python tests/browser.py` with those installed. Set CHROMIUM to a browser executable if needed.

## Request and data contract

Use a product name or listed alias, a variant such as 128 GB or UK 9, a limit, one payment choice and a deadline. **Under**, **below** and **less than** are strict. **Up to**, **at most**, **budget** and a bare rupee amount include the boundary. Use whole INR or shorthand such as 7.05k. A card name means the shopper is eligible for that card's stated offer. Supported cards are HDFC, ICICI, SBI and AXIS. Omitted card means no card discount. Use today, tomorrow or within N days.

The controlled parser allows exploratory searches with omitted limits. They have no price ceiling and a 90-day delivery horizon. Check the interpreted constraints before using a result. Unknown terms, conflicting caps and unresolved variants can trigger clarification. This parser cannot interpret arbitrary prose, local holidays, pin codes, EMI terms or multiple products.

The included five variants and 19 listings are fictional fixtures in [src/catalog.js](src/catalog.js), based on the supplied CartProof archive plus an Orbit Mini tie control. No quotes were scraped or obtained from a merchant. The named banks illustrate payment rules. The headphone illustration was generated for this demo. The embedded Inter font subset uses the [SIL Open Font License](ui/OFL.txt).

For your own data, copy [examples/custom.json](examples/custom.json) and replace the array in Catalog. Record one unit, tax included, at the same destination and checkout time. Use public or anonymized data. Keep the original observation time, source and evidence separately.

| Record | Required fields and optional terms |
| --- | --- |
| Product | `product`, `variant`, `offers`. The normalized product and variant together identify an exact SKU. Optional `aliases` and `kind` (audio, phone, shoe, other). |
| Listing | Globally unique `id` of 1–20 ASCII letters, digits or hyphens, plus `store`, positive `price`, and `days` from 0 to 90. Optional fixed `fee` and deferred `cashback` default to zero. |
| Discounts | Optional `coupon` with code, off and min. Optional `bank` with card, percent, cap and min. Use `stack:true` only when combining is allowed. |
| Checkout | Optional `checkout` object with replacement price, stock boolean or reject boolean for the coupon. Mark possible price drops with `allowMarkdown:true`. Missing exceptions mean the stated terms are assumed to hold. |

The validator accepts up to 40 variants with 1–20 offers each. Monetary fields are integers from ₹0 to ₹1 crore, subject to positive prices. Percentage is an integer from 0 to 100. Fees, ETA and payment rules stay fixed. A successful replay checks consistency with the input snapshot. It cannot authenticate the source, ensure freshness or independently confirm card eligibility.

## Agent and evidence

[ReAct, Yao et al., 2023](https://arxiv.org/abs/2210.03629) motivates alternating tool actions with observations. In [src/agent.js](src/agent.js) each function response becomes a tool message for the next model turn. EchoMart's failure is first observable during checkout. The next action can switch to PixelCart. [src/engine.js](src/engine.js) implements the same session for the offline controller. The price bound, tool permissions and final verifier are specific to CartProof. The project does not reproduce the paper's experiments.

| Tool | Evidence and guard |
| --- | --- |
| search({}) | Resolve the fixed request and return listing metadata. Clarification can go straight to finish. |
| compare({}) | Enumerate eligible payment paths, reasons for failures, estimates and guaranteed floors. Checkout exceptions remain hidden. |
| checkout({ids}) | Probe previously unchecked, on-time IDs. Recompute each amount from the observed stock, price and code acceptance. |
| finish({id}) | Accept only the best verified ID or a justified null. Reject early decisions when an unchecked listing could still win. |

Each export includes the query, **entire quote snapshot**, accepted calls, observations and decision. Inspect it before sharing. Model metrics include sanitized failure descriptions. Free-form model output, private reasoning and provider credentials are excluded. Replay reruns accepted calls against the saved snapshot and compares observations and final evidence. Timing, controller identity and rejected model attempts are outside the replay check.

## Optional model controller

The local server and CLI support OpenAI-compatible Chat Completions with function calling. For an already running local endpoint, set the environment variables in your shell. Substitute your installed model name.

```sh
export MODEL_BASE_URL=http://127.0.0.1:11434/v1
export MODEL_NAME=your-tool-capable-model
node cli.js --model "Sonic Arc Pro under 8000 with HDFC within 4 days"
node evaluate.js --model --limit=3
node server.js
```

For a hosted endpoint, set a trusted HTTPS API root and supply MODEL_API_KEY through the server environment only. The default root is https://api.openai.com/v1. The UI exposes **LLM · external** only on a configured local server and requests confirmation before transmission. The query and tool observations go to that provider. Use non-sensitive examples and account for possible fees. The local server binds to loopback.

The ceiling is 12 requests per case, 45 seconds per provider request, 24 calls per response and three invalid calls per run. Protocol errors, exhaustion and provider failures suppress recommendations. The runner defaults to three cases. Use `--limit=40` for the full suite. It reports exact matches, failures, calls, listing probes, rounds, elapsed time and tokens when available. A failed case causes a nonzero exit. No live-model score is included.

See [the experiment and cost analysis](docs/EXPERIMENT.md), [live provider design](docs/PROVIDER.md) and [interview script](docs/INTERVIEW.md).
