// Copy for the per-model AI Gateway landing pages (src/app/ai-gateway/<model-id>).
// Numbers (prices, context window, inputs, release date) are NOT written here: the
// page reads them from the catalog (src/app/models.json/data.json, refreshed from
// the gateway on every build) so the copy can't drift from what the gateway serves.
// Claims about the model itself cite the lab's own announcement.

const GEMINI_4_NEON_ANNOUNCEMENT_URL =
  'https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/';

const gemini4NeonPageContent = {
  // Bump when this page's copy changes; shown on the page.
  updatedOn: '2026-12-08',
  modelId: 'gemini-4-neon',
  slug: 'ai-gateway/gemini-4-neon',
  hero: {
    label: 'Google Gemini 4 Neon on Neon AI Gateway',
    title: 'Call Gemini 4 Neon from your Neon backend',
    titleLines: ['Call Gemini 4 Neon', 'from your Neon backend'],
    description:
      "Google's Gemini 4 Neon is in the Neon AI Gateway catalog. Call it with your Neon credential, pay Google's published per-token rate with no markup, and keep the SDK you already use.",
    primaryAction: { label: 'Start building', linkKey: 'signup' },
    secondaryAction: { label: 'Model docs', linkKey: 'aiGatewayGemini4NeonDocs' },
  },
  specs: {
    label: 'At a glance',
    title: 'Gemini 4 Neon on Neon AI Gateway',
  },
  overview: {
    label: 'The model',
    title: 'Between Carbon and Hydrogen in the Gemini 4 family.',
    highlightedTitle:
      'Google built it for complex software engineering, knowledge work, and science.',
    items: [
      {
        id: 'depth-and-efficiency',
        title: 'Depth and efficiency',
        description:
          'Google describes Carbon as the model for the hardest long-horizon projects and Hydrogen as the model for fast everyday execution. Neon sits between them, with four thinking levels you can raise for harder problems.',
      },
      {
        id: 'multimodal-context',
        title: 'Multimodal, 1M-token context',
        description:
          'Send text, images, video, audio, and PDFs in a single request. Spreadsheets, charts, and recordings fit in one context window instead of a pipeline of smaller calls.',
      },
      {
        id: 'agents-and-tools',
        title: 'Built for agents and tools',
        description:
          'Google built it for long-running agent workflows and tool-heavy tasks: multi-file debugging and refactoring with targeted edits, or orchestrating parallel subagents.',
      },
    ],
    source: {
      text: 'Model claims come from Google’s announcement of Gemini 4 Neon, November 18, 2026.',
      linkText: 'Read the announcement',
      url: GEMINI_4_NEON_ANNOUNCEMENT_URL,
    },
  },
  gatewayBenefits: {
    label: 'Why Neon AI Gateway',
    title: 'One credential, no markup, two endpoints.',
    description:
      'Gemini 4 Neon is one of the models behind a single Neon AI Gateway token. Switching to it from Claude, GPT, or an open-weight model means changing a string.',
    items: [
      {
        title: 'One credential.',
        description:
          'Your Neon AI Gateway token covers Gemini 4 Neon alongside models from Anthropic, OpenAI, and open-weight labs. No Google Cloud project or Gemini API key to set up.',
      },
      {
        title: 'No markup.',
        description:
          "You pay Google's published per-token rate for input, output, and cached input, with nothing added on top. Buy prepaid credits; one credit is one US dollar.",
      },
      {
        title: 'One bill.',
        description:
          'Token spend lands on your Neon invoice next to Lakebase Postgres, Functions, Object Storage, and Managed Better Auth.',
      },
      {
        title: 'Two endpoints.',
        description:
          'Call it on the OpenAI-compatible chat completions endpoint with the OpenAI SDK, AI SDK, or Mastra. Or keep your google-genai code and use the native Gemini endpoint, where temperature and thinking level work.',
      },
      {
        title: 'Branches with your backend.',
        description:
          'Each Neon branch has its own gateway endpoint. A preview or agent branch calls Gemini 4 Neon without touching production usage.',
      },
      {
        title: 'Served by Databricks.',
        description:
          'Requests run on Databricks Foundation Model APIs, which handle more than 145 trillion tokens a month.',
      },
    ],
  },
  examples: {
    label: 'Code',
    title: 'Paste the model ID into the SDK you already use.',
    description:
      'These examples run against the gateway as written. Set the two environment variables from the Neon Console or with neon env pull, then pick your client.',
    docsLinkText: 'Full examples, including the native Gemini endpoint, are in the model docs.',
  },
  faqItems: [
    {
      question: 'What is Gemini 4 Neon?',
      answer:
        '<p>Gemini 4 Neon is a Google model in the Gemini 4 family, announced on November 18, 2026. Google positions it between Gemini 4 Carbon, its model for the hardest long-horizon work, and Gemini 4 Hydrogen, its model for fast everyday execution. It accepts text, images, video, audio, and PDFs, has a 1M-token context window, and has four thinking levels. See <a href="https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/" target="_blank" rel="noopener noreferrer">Google&apos;s announcement</a> for the model itself.</p>',
      initialState: 'open',
    },
    {
      question: 'Is Gemini 4 Neon made by Neon?',
      answer:
        '<p>No. Google makes Gemini 4 Neon and names the Gemini 4 models after chemical elements: Hydrogen, Neon, Argon, Carbon. Neon is the backend for apps and agents from Databricks, built around Lakebase Postgres. The shared name is a coincidence. This page covers calling Google&apos;s model through Neon AI Gateway.</p>',
    },
    {
      question: 'What does Gemini 4 Neon cost on Neon AI Gateway?',
      answer:
        '<p>You pay Google&apos;s published per-token rate with no Neon markup. The current input, output, and cached-input prices per million tokens are shown at the top of this page and in the <a href="/docs/ai-gateway/models/gemini-4-neon">model docs</a>, both read from the live catalog. Inference is paid from prepaid AI Gateway credits; one credit is $1 USD and the minimum purchase is $5.</p>',
    },
    {
      question: 'Which endpoints serve Gemini 4 Neon?',
      answer:
        '<p>Two. The OpenAI-compatible chat completions endpoint at <code>/v1/chat/completions</code>, which the OpenAI SDK, AI SDK, and Mastra examples on this page use, and the native Gemini endpoint at <code>/gemini/v1beta/models/gemini-4-neon:generateContent</code>, which works with the <code>google-genai</code> SDK. It isn&apos;t served on the OpenAI Responses or Anthropic Messages endpoints. See <a href="/docs/ai-gateway/gemini">Gemini API</a> for the native endpoint.</p>',
    },
    {
      question: 'Can I set temperature or a thinking level?',
      answer:
        '<p>Not on chat completions: a request that sets <code>temperature</code> or <code>reasoning_effort</code> returns <code>400</code>, so leave both out there. On the native Gemini endpoint, <code>temperature</code> and <code>thinkingConfig.thinkingLevel</code> both work. See <a href="/docs/ai-gateway/chat-completions#switching-models">Switching models</a> for the per-model notes.</p>',
    },
    {
      question: 'How is Gemini 4 Neon different from Gemini 4 Carbon and Hydrogen on Neon?',
      answer:
        '<p>All three are in the catalog with a 1M-token context window. Google positions Carbon for the hardest long-horizon projects, Hydrogen for fast everyday execution, and Neon in between. Carbon and Neon accept text, images, video, audio, and PDFs; Hydrogen is text-only on the gateway. Compare current prices in the <a href="/ai-gateway#models">model catalog</a>.</p>',
    },
    {
      question: 'Does it work with the AI SDK and Mastra?',
      answer:
        '<p>Yes. With the AI SDK, install <code>@neon/ai-sdk-provider</code> and pass <code>neon(&apos;gemini-4-neon&apos;)</code> as the model. With Mastra, set the model to <code>neon/gemini-4-neon</code>. Both read <code>NEON_AI_GATEWAY_TOKEN</code> and <code>NEON_AI_GATEWAY_BASE_URL</code> from the environment.</p>',
    },
    {
      question: 'Which regions and plans can use it?',
      answer:
        '<p>AI Gateway is available in AWS US East (Ohio), AWS US East (N. Virginia), AWS Europe (Frankfurt), and AWS Asia Pacific (Singapore). Create your project in one of those regions. It works on every Neon plan, including Free, once your organization has prepaid credits. See <a href="/docs/ai-gateway/models">Model reference</a> for the current region list.</p>',
    },
    {
      question: 'What are the rate limits?',
      answer:
        '<p>The gateway applies a default limit of 200,000 input tokens per minute and 200,000 output tokens per minute, and the upstream model applies its own output limit. Requests over a limit return <code>429</code> with the limit named in the body. Limits can be raised on request. See <a href="/docs/ai-gateway/models#rate-limits">Rate limits</a>.</p>',
    },
  ],
};

module.exports = { gemini4NeonPageContent, GEMINI_4_NEON_ANNOUNCEMENT_URL };
