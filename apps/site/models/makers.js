// who makes a model, who sells it, and how much we know about the seller. written by hand; everything else comes from the data
// maker: [name people use, its own listing in models.dev, its price page]
export const MAKERS = {
  openai: ['OpenAI', 'openai', 'https://developers.openai.com/api/docs/pricing'],
  anthropic: ['Anthropic', 'anthropic', 'https://platform.claude.com/docs/en/about-claude/pricing'],
  google: ['Google', 'google', 'https://ai.google.dev/gemini-api/docs/pricing'],
  xai: ['xAI', 'xai', 'https://docs.x.ai/docs/models'],
  meta: ['Meta', 'meta', 'https://dev.meta.ai/docs/pricing-rate-limits'],
  mistral: ['Mistral', 'mistral', 'https://mistral.ai/pricing'],
  deepseek: ['DeepSeek', 'deepseek', 'https://api-docs.deepseek.com/quick_start/pricing'],
  alibaba: ['Alibaba', 'alibaba', 'https://www.alibabacloud.com/help/en/model-studio/model-pricing'],
  zhipuai: ['Z.ai', 'zai', 'https://docs.z.ai/guides/overview/pricing'],
  moonshotai: ['Moonshot AI', 'moonshotai', 'https://platform.kimi.ai/docs/pricing/chat'],
  minimax: ['MiniMax', 'minimax', 'https://platform.minimax.io/docs/pricing/overview'],
  cohere: ['Cohere', 'cohere', 'https://cohere.com/pricing'],
  xiaomi: ['Xiaomi', 'xiaomi', 'https://platform.xiaomimimo.com'],
  amazon: ['Amazon', 'amazon-bedrock', 'https://aws.amazon.com/bedrock/pricing/'],
  nvidia: ['NVIDIA', 'nvidia', 'https://build.nvidia.com/models'],
  microsoft: ['Microsoft', 'azure', 'https://azure.microsoft.com/en-us/pricing/details/ai-foundry-models/microsoft/'],
  stepfun: ['StepFun', 'stepfun-ai', 'https://platform.stepfun.ai/docs/en/pricing/details'],
  tencent: ['Tencent', 'tencent-tokenhub', null],
  'bytedance-seed': ['ByteDance Seed', 'byteplus', 'https://docs.byteplus.com/en/docs/ModelArk/1544106'],
  inclusionai: ['inclusionAI', 'bailing', null],
  perplexity: ['Perplexity', 'perplexity', 'https://docs.perplexity.ai/getting-started/pricing'],
  inception: ['Inception', 'inception', null], upstage: ['Upstage', 'upstage', null], sakana: ['Sakana AI', 'sakana', null],
  thinkingmachines: ['Thinking Machines', 'thinkingmachines', null], poolside: ['Poolside', 'poolside', null], morph: ['Morph', 'morph', null],
  reflection: ['Reflection', 'reflection', null], sarvam: ['Sarvam', 'sarvam', null], sensenova: ['SenseNova', 'sensenova', null], subquadratic: ['Subquadratic', 'subq', null],
  meituan: ['Meituan', 'longcat', null], 'arcee-ai': ['Arcee AI', 'arcee', null], liquid: ['Liquid AI', 'liquid', null], abacusai: ['Abacus.AI', 'abacus', null], 'swiss-ai': ['Swiss AI', null, null],
  'aion-labs': ['AionLabs', null, null], nousresearch: ['Nous Research', null, null], ibm: ['IBM', 'watsonx', null], ai21: ['AI21', null, null], writer: ['Writer', null, null], baidu: ['Baidu', null, null], rekaai: ['Reka', null, null],
  allenai: ['Ai2', null, null], openbmb: ['OpenBMB', null, null], voyageai: ['Voyage AI', null, null], baai: ['BAAI', null, null], sao10k: ['Sao10K', null, null], thedrummer: ['TheDrummer', null, null], 'prime-intellect': ['Prime Intellect', 'prime', null], huawei: ['Huawei', 'huawei-maas', null], kwaipilot: ['Kwaipilot', null, null], elevenlabs: ['ElevenLabs', null, null],
};
export const makerName = (id) => MAKERS[id]?.[0] || String(id).replace(/(^|-)([a-z])/g, (_, a, b) => (a ? ' ' : '') + b.toUpperCase());

// sellers whose price may be called the cheapest: makers, the large clouds and inference companies people would really put a
// card down for. everyone else in models.dev is still listed, below these, and never named in an answer
export const KNOWN = new Set(['amazon-bedrock', 'azure', 'google-vertex', 'google-vertex-anthropic', 'databricks', 'snowflake-cortex', 'watsonx', 'oci', 'digitalocean', 'cloudflare-workers-ai',
  'togetherai', 'fireworks-ai', 'deepinfra', 'groq', 'cerebras', 'sambanova', 'baseten', 'novita-ai', 'siliconflow', 'nebius', 'openrouter', 'vercel', 'huggingface', 'friendli', 'crusoe', 'gmicloud', 'scaleway', 'ovhcloud',
  'venice', 'wandb', 'chutes', 'io-net', 'vultr', 'stackit', 'nvidia', 'perplexity', 'ibm', 'hetzner', 'modal', 'morph', 'phala', 'tinfoil', 'berget', 'inference', 'infomaniak', 'helicone', 'requesty', 'poe', 'huawei-maas', 'tenstorrent', 'opencode',
  ...Object.values(MAKERS).map((m) => m[1]).filter(Boolean)]);
// resellers that pass other companies' endpoints on. their price is real but it is a second bill for the same model
export const ROUTERS = new Set(['openrouter', 'vercel', 'requesty', 'poe', 'helicone', 'nano-gpt', 'aihubmix', 'kilo', 'zenmux', 'opencode', 'huggingface', 'llmgateway', 'fastrouter', 'aimlapi', 'edenai', 'cortecs', '302ai', 'cloudflare-ai-gateway']);
// the seller names people use, where the list has a shorter or odd one
export const CALLED = { 'google-vertex': 'Google Vertex AI', azure: 'Microsoft Azure', oci: 'Oracle Cloud', wandb: 'Weights & Biases', prime: 'Prime Intellect', abacus: 'Abacus.AI', xai: 'SpaceXSI (xAI)', 'stepfun-ai': 'StepFun', minimax: 'MiniMax' };
// a monthly plan, not a price per token: never in a price table
export const isPlan = (id) => /(-plan(-|$)|coding-plan|step-plan|github-copilot|gitlab|ollama-cloud|opencode-go|lmstudio|cline-pass|plan-(cn|sgp|ams|intl))/.test(id);
// the same company's second door (mainland prices, a eu copy): folded into its first
export const TWIN = { 'moonshotai-cn': 'moonshotai', 'minimax-cn': 'minimax', 'alibaba-cn': 'alibaba', 'siliconflow-cn': 'siliconflow', zhipuai: 'zai', stepfun: 'stepfun-ai', 'azure-cognitive-services': 'azure', 'google-vertex-anthropic': 'google-vertex', 'llmgateway-providers': 'llmgateway', 'munito-eu': 'munito', 'perplexity-agent': 'perplexity', volcengine: 'byteplus' };
