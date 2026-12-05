# Evaluation AI budget, checked 20 October 2026

Current development uses Gemini 3.5 Flash-Lite Free for the confirmed adult owner's non-sensitive examples. No billing, card, credits or paid request was enabled. This is separate from choosing a provider for participant research.

Gemini Free may use submitted text/images and replies for product improvement and human review. Its terms say not to send personal, confidential or sensitive information. That makes uncontrolled participant-authored material a poor fit. A fixed task using only fictional, non-personal sources could potentially use Free if the ethics arrangements permit it. Free is not categorically forbidden for every evaluation. [Gemini terms](https://ai.google.dev/gemini-api/terms)

For a paid evaluation, Gemini's standard paid service does not use prompts/responses for product improvement, while limited safety logging still applies. Paying does not automatically secure ethics approval or improve the same model's answers. [Paid-service data terms](https://ai.google.dev/gemini-api/terms)

| Candidate | Input / output per million tokens, USD | 200 requests at 10,000 input + 4,000 output tokens each |
| --- | --- | --- |
| Gemini 3.5 Flash-Lite Standard | $0.30 / $2.50 | $2.60, roughly RM13 |
| GPT-6 Luna | $0.10 / $0.50 | $0.60, roughly RM3 |

Gemini pricing includes image input and thinking output in the billable totals. GPT-6 Luna supports image input and structured output, but no live quality comparison has been performed. [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing), [GPT-6 Luna model/pricing](https://developers.openai.com/api/docs/models/gpt-6-luna)

These are workload calculations, using RM5/USD as an explicit planning assumption, not a current exchange-rate quote. Include image tokens, thinking, retries, taxes, payment requirements and any minimum top-up before budgeting. RM100 appears sufficient for this stated workload; it is not a spending guarantee.

OpenAI API inputs are not used for model training by default unless opted in. Standard abuse monitoring can retain content for up to 30 days, with exceptions. A Responses implementation would need store:false, which is not equivalent to zero retention. [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data)

Recommendation: keep the existing free development setup now. Before participant collection, confirm provider/data flows/storage/access/retention with Dr Marina, run a small pilot with identical non-sensitive sources, then pin one model and configuration for the comparison. Moving to paid Gemini would reuse the current integration; moving to OpenAI requires a separately approved adapter. Neither change is authorized by the RM100 budget answer alone.
