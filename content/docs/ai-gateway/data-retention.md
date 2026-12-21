---
title: Neon AI Gateway data retention
subtitle: What Databricks and model providers retain when you use Neon AI Gateway
summary: >-
  Most Neon AI Gateway models run on Databricks Model Serving, where
  Databricks may temporarily store inputs and outputs for up to 30 days to
  prevent, detect, and mitigate abuse. OpenAI and Anthropic may retain data
  for safety purposes for certain models. Jev is hosted by TypeSafe AI, and
  TypeSafe AI's terms apply.
enableTableOfContents: true
updatedOn: '2026-12-21T16:58:09.941Z'
---

Neon AI Gateway gives you one credential for many models. Most models are served through [Databricks Model Serving](https://docs.databricks.com/aws/en/machine-learning/model-serving), and data retention for those requests follows Databricks' policy, which covers what Databricks retains and what partner model providers may retain.

This page summarizes those policies. For the authoritative and latest terms, see [Databricks Model Serving data retention](https://docs.databricks.com/aws/en/machine-learning/model-serving#data-retention) and, for Jev, the TypeSafe AI [data processing addendum](https://typesafe.ai/legal/data-processing).

## Databricks data retention

For all Model Serving workloads, Databricks retains container build logs for up to 30 days and metrics data for up to 14 days.

As part of providing the service, Databricks may temporarily process and store your inputs and outputs to prevent, detect, and mitigate abuse or harmful uses. Your inputs and outputs are:

- Isolated from those of other customers
- Stored in the region where your request was processed, for up to 30 days
- Only accessible for detecting and responding to security or abuse concerns

## Partner model provider data retention

Partner model providers may retain data for safety purposes. This retention relies on automated scanning before any limited human review.

### OpenAI

In accordance with [OpenAI's safety retention policy](https://developers.openai.com/api/docs/guides/your-data#safety-retention), for `gpt-5-5`, `gpt-5-5-pro`, and future models, OpenAI may retain certain coding and routing customers' content that OpenAI's classifiers detect as potentially violating OpenAI's usage policies. Otherwise, retention isn't affected.

Coding and routing customers are customers that:

- Provide software engineering or deployment work for third parties, such as code generation, code completion, and agentic development or deployment workflows
- Act as model-access intermediary platforms or services that let third parties use OpenAI models for cyber-risk-relevant software development, alongside access to other providers' models

All other customers may be subject to additional retention upon advance notice.

### Anthropic

For Anthropic's Fable 5 and future Mythos-class models, all customers are subject to data retention for safety purposes, as described in [Anthropic's data retention practices](https://support.claude.com/en/articles/15425996-data-retention-practices-for-mythos-class-models).

## TypeSafe AI data retention

Jev is hosted by TypeSafe AI, Inc. Its [data processing addendum](https://typesafe.ai/legal/data-processing) and [privacy policy](https://typesafe.ai/legal/privacy-policy) describe how TypeSafe AI handles your requests. The privacy policy states that TypeSafe AI:

- Doesn't train or fine-tune AI or machine learning models on your prompts or other input
- Retains personal data for as long as reasonably necessary to provide its services
- Hosts its services in the United States

Neither document gives a fixed retention period for inputs or outputs.

[`neon-auto`](/docs/ai-gateway/neon-auto) uses Jev as its decision model. For each request that needs a decision, a clipped copy of the conversation goes to TypeSafe AI, and TypeSafe AI's terms apply to it. See [Data handling](/docs/ai-gateway/neon-auto#data-handling) for what's sent. The model that `neon-auto` picks then handles the request under its own provider's terms.

<NeedHelp/>
