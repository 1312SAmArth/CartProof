# CartProof

**Which store will actually charge the least at checkout, and how many stores must we check to know?**

CartProof is a tool-using shopping agent and an evaluation harness for Indian checkout offers. A controller can be a local algorithm or a language model. Both must justify the final answer through the same read-only tools. Run a synthetic checkout, watch a coupon fail, then inspect the evidence that the next store wins.

## Try it in 60 seconds

Open **dist/index.html** directly in a modern browser. No install, network or API key is required for the two deterministic policies.

1. The default search is for Sonic Arc Pro headphones under ₹8,000 with HDFC. EchoMart appears to cost ₹6,390. Its coupon fails, so checkout becomes ₹7,990.
2. PixelCart wins at ₹7,050. The arithmetic is ₹8,299 − ₹500 − ₹779 + ₹30. The card discount is rounded down to whole rupees. Three other stores cannot beat that total, even under their most favourable valid terms.
3. Switch to ICICI. AudioBay wins at ₹6,998. Its ₹800 deferred cashback is shown separately.
4. In **Eval lab**, click **Ambiguous capacity** and choose a phone variant. Review **Tool calls** and export the trace.
5. Try your own quotes in **Catalog**. The sample merchants and prices are fictional. Checkout here means checking a supplied record. There is no retailer connection, live stock lookup or purchase flow.

## Run the project

Use Node.js 24.2 or newer in the project directory. All runtime and test dependencies are built in.

```sh
node --test
node evaluate.js
node cli.js "Nova 12 128 GB under 23k with SBI"
node cli.js --catalog=examples/custom.json "Desk Lamp with SBI"
node server.js
```

Open http://127.0.0.1:3030 while the server runs. Stop it with Ctrl+C. Rebuild the portable file with `node build.js`. To compare with exhaustive verification, add `--full` to a CLI search.

### Let a language model drive the tools

The optional backend calls an OpenAI-compatible Chat Completions endpoint with function tools. Choose a model supporting multi-turn function calls. A local example for PowerShell, assuming the model is already installed and served by Ollama, is below. Substitute your actual installed model name.

```powershell
$env:MODEL_BASE_URL = "http://127.0.0.1:11434/v1"
$env:MODEL_NAME = "qwen3:8b"
node cli.js --model "Sonic Arc Pro headphones under 8000 with HDFC"
node server.js
```

Choose **LLM · external** in the policy menu on the local server. For a hosted provider, set MODEL_BASE_URL to its trusted HTTPS API root, MODEL_NAME to a compatible model and MODEL_API_KEY through your local environment. The default API root is https://api.openai.com/v1. Keep keys out of the browser and Git. Model mode transmits the query and tool outputs, including merchant details, to the configured endpoint. Use public test data. Hosted calls may incur charges. The server binds to loopback only.

```sh
node evaluate.js --model --limit=3
```

This runs three cases by default. Set the limit to 28 for the full suite. Record the model, exact matches, error count, tokens when reported, probes and elapsed time. There is a maximum of 12 model requests per case with a 45-second timeout per request. Invalid calls return structured feedback, with a cutoff after three failures. Provider errors stop the run. No automatic policy fallback or fabricated model score.

### Inspect a tool session

Run `node cli.js --interactive`, then enter the lines from **examples/session.jsonl** one at a time. The first line of output identifies the query. Compare subsequent observations with **examples/observations.jsonl**. This is a recorded interactive example, independent of the provider integration.

```powershell
Get-Content examples/session.jsonl | node cli.js --interactive
```

## Design

| Component | Responsibility |
| --- | --- |
| src/catalog.js | Validate offers, fixtures, unique IDs and price change constraints |
| src/engine.js | Resolve intent, price combinations, derive floors, enforce tool order and certify the final decision |
| src/agent.js | Prompt, tool schemas, bounded model loop, error handling and usage measurements |
| src/benchmark.js | Fixed labels and four policies with shared parsing and tie-breaking |
| ui/ | Browser interface, generated inline art and local evaluation lab |
| server.js | Optional model API and loopback UI |
| docs/ | Build brief, raw results, experiment design and interview notes |

The [ReAct paper](https://arxiv.org/abs/2210.03629) motivates interleaving actions and external observations. Here a rejected coupon changes the next decision. The model chooses tools and arguments. Code controls monetary calculations and rejects a premature or incorrect finish. The trace contains actions and observations only. The offline policy uses the same session API. The language parser is rule-based in both modes.

**Tool contract**

1. `search({})` resolves the immutable request and returns listing metadata. A missing variant or unsupported product can trigger clarification.
2. `compare({})` returns on-time candidates, combinations, projected totals and lower bounds. Checkout exceptions stay hidden.
3. `checkout({ids})` reads previously unchecked records and recomputes actual payable totals. Each distinct listing is counted as a probe, including batched calls.
4. `finish({id})` succeeds only for the verified best eligible ID, or null for clarification or no deal. The controller cannot finish if an unchecked candidate can still win.

## Your own catalog

Copy **examples/custom.json** into Catalog and edit it. Use unique alphanumeric IDs or hyphens and one object per exact variant. Every offer needs id, store, price and days. Optional fields are fee, cashback, coupon, bank, stack, allowMarkdown and checkout. For fixed coupons supply code, off and min. For bank offers supply card, percent, cap and min. Set stack to true only if both discounts may combine. A checkout object can contain a new price, stock=false or reject=true. A price drop requires allowMarkdown=true. All other offer terms stay fixed. An omitted exception means the entered terms are assumed to hold.

Supported input includes an exact product name or listed alias, capacity such as 128 GB, shoe size such as UK 9, a single card from HDFC, ICICI, SBI or AXIS, an optional deadline such as within 2 days, and a limit such as under ₹8k or up to 8000. Missing card means no card discount. **Under** is strict. **Up to** includes the boundary. Check the parsed intent in the trace. Unsupported modifiers can be ignored. Treat this as a controlled comparison tool. It does not perform open-world product matching, handle EMI or loyalty programmes, or validate a cardholder's eligibility with a bank.

See [the experiment](docs/EXPERIMENT.md), [interview guide](docs/INTERVIEW.md) and [reusable build prompt](docs/BUILD_PROMPT.md).
