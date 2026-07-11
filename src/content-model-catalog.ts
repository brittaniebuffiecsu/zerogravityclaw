// ── Free Model Catalog by Content Type ──────────────────────────
// Ranked "best-first" picks for each generation category.
// Public app tiers unlock from the lower 7 models upward.

import type { BuildType, PlanId } from "./subscription.js";

export type ContentModelType =
  | "reasoning"
  | "general_text"
  | "coding"
  | "vision_chat"
  | "image_generation"
  | "image_editing"
  | "video_generation"
  | "text_to_speech"
  | "speech_to_text"
  | "ocr"
  | "embeddings"
  | "uncensored";

export type ContentModelEndpoint =
  | "chat_completions"
  | "hf_inference"
  | "asr"
  | "tts"
  | "embeddings";

export type FreeTierType = "free_api" | "free_with_limits" | "open_weights";

export interface RankedContentModel {
  rank: number;
  model: string;
  provider: string;
  endpoint: ContentModelEndpoint;
  freeTier: FreeTierType;
  integrated: boolean;
  notes: string;
}

export interface ContentModelGroup {
  type: ContentModelType;
  title: string;
  bestModel: string;
  models: RankedContentModel[];
}

export interface TieredContentModel extends RankedContentModel {
  unlocked: boolean;
}

export interface TieredContentModelGroup {
  type: ContentModelType;
  title: string;
  bestModel: string;
  models: TieredContentModel[];
  unlockedCount: number;
  lockedCount: number;
}

interface ModelSeed {
  model: string;
  provider: string;
  endpoint: ContentModelEndpoint;
  freeTier?: FreeTierType;
  integrated?: boolean;
  notes?: string;
}

const MODELS_PER_CATEGORY = 20;

export const MODEL_ACCESS_UNLOCK_COUNTS: Record<PlanId, number> = {
  free: 7,
  starter: 10,
  pro: 13,
  business: 17,
  godmode: 20,
};
export const MODEL_SWITCH_TOP_RESET_INTERVAL = 5;

const CHAT_CATEGORY_TYPES: ContentModelType[] = ["reasoning", "general_text", "coding", "vision_chat", "uncensored"];

const chatHf = (model: string, notes = ""): ModelSeed => ({
  model,
  provider: "huggingface-router",
  endpoint: "chat_completions",
  freeTier: "free_with_limits",
  integrated: true,
  notes,
});

const chatOpenRouter = (model: string, notes = ""): ModelSeed => ({
  model,
  provider: "openrouter",
  endpoint: "chat_completions",
  freeTier: "free_api",
  integrated: true,
  notes,
});

const chatGroq = (model: string, notes = ""): ModelSeed => ({
  model,
  provider: "groq",
  endpoint: "chat_completions",
  freeTier: "free_with_limits",
  integrated: true,
  notes,
});

const hfGeneric = (
  model: string,
  endpoint: ContentModelEndpoint,
  notes = "",
  freeTier: FreeTierType = "open_weights",
): ModelSeed => ({
  model,
  provider: "huggingface-inference",
  endpoint,
  freeTier,
  integrated: false,
  notes,
});

const seedGroups: Array<{ type: ContentModelType; title: string; seeds: ModelSeed[] }> = [
  {
    type: "reasoning",
    title: "Reasoning / Deep Analysis",
    seeds: [
      chatHf("Qwen/Qwen3.5-397B-A17B:cheapest", "Top-tier deep reasoning with multimodal context."),
      chatHf("zai-org/GLM-5:cheapest", "High-quality strategic reasoning and planning."),
      chatHf("deepseek-ai/DeepSeek-R1:cheapest", "Reasoning-specialized chain-of-thought style model."),
      chatOpenRouter("nousresearch/hermes-3-llama-3.1-405b:free", "Top-tier free reasoning & uncensored model."),
      chatOpenRouter("qwen/qwen3-vl-235b-a22b-thinking", "Strong multimodal reasoning at scale."),
      chatOpenRouter("openai/gpt-oss-120b:free", "Strong open reasoning model at free API tier."),
      chatOpenRouter("qwen/qwen3-vl-30b-a3b-thinking", "Efficient reasoning with vision and MoE architecture."),
      chatOpenRouter("qwen/qwen3-235b-a22b:free"),
      chatOpenRouter("qwen/qwen3-next-80b-a3b-instruct:free"),
      chatOpenRouter("z-ai/glm-4.5-air:free"),
      chatHf("moonshotai/Kimi-K2.5:cheapest"),
      chatHf("deepseek-ai/DeepSeek-V3.2:cheapest"),
      chatHf("meta-llama/Llama-3.3-70B-Instruct:cheapest"),
      chatHf("google/gemma-3-27b-it:cheapest"),
      chatOpenRouter("mistralai/mistral-small-3.1-24b-instruct:free"),
      chatOpenRouter("stepfun/step-3.5-flash:free"),
      chatOpenRouter("openai/gpt-oss-20b:free"),
      chatOpenRouter("qwen/qwen3-coder:free"),
      chatOpenRouter("qwen/qwen3-4b:free"),
      chatOpenRouter("google/gemma-3-12b-it:free"),
      chatOpenRouter("meta-llama/llama-3.3-70b-instruct:free"),
      chatGroq("llama-3.3-70b-versatile"),
      chatGroq("llama-3.1-8b-instant", "Common fast baseline for free-tier reliability."),
    ],
  },
  {
    type: "general_text",
    title: "General Text Generation",
    seeds: [
      chatHf("deepseek-ai/DeepSeek-V3.2:cheapest", "Best blend of speed and quality for broad text tasks."),
      chatOpenRouter("nousresearch/hermes-3-llama-3.1-405b:free", "Priority free general-purpose model."),
      chatOpenRouter("cognitivecomputations/dolphin-mistral-24b-venice-edition:free", "Fast uncensored general chat."),
      chatOpenRouter("stepfun/step-3.5-flash:free", "MoE flash model with high intelligence."),
      chatHf("moonshotai/Kimi-K2.5:cheapest"),
      chatHf("zai-org/GLM-5:cheapest"),
      chatHf("Qwen/Qwen3.5-397B-A17B:cheapest"),
      chatHf("meta-llama/Llama-3.3-70B-Instruct:cheapest"),
      chatOpenRouter("openai/gpt-oss-120b:free"),
      chatHf("google/gemma-3-27b-it:cheapest"),
      chatOpenRouter("z-ai/glm-4.5-air:free"),
      chatOpenRouter("qwen/qwen3-235b-a22b:free"),
      chatOpenRouter("mistralai/mistral-small-3.1-24b-instruct:free"),
      chatOpenRouter("openai/gpt-oss-20b:free"),
      chatOpenRouter("qwen/qwen3-coder:free"),
      chatOpenRouter("qwen/qwen3-4b:free"),
      chatOpenRouter("google/gemma-3-12b-it:free"),
      chatOpenRouter("google/gemma-3-4b-it:free"),
      chatGroq("llama-3.3-70b-versatile"),
      chatGroq("llama-3.1-8b-instant"),
    ],
  },
  {
    type: "coding",
    title: "Coding / Dev Content",
    seeds: [
      chatHf("Qwen/Qwen3-Coder-30B-A3B-Instruct:cheapest", "Best free-tier coding specialist in this stack."),
      chatHf("Qwen/Qwen3-Coder-Next:cheapest"),
      chatOpenRouter("qwen/qwen3-coder:free"),
      chatHf("Qwen/Qwen2.5-Coder-7B-Instruct:cheapest"),
      chatOpenRouter("openai/gpt-oss-120b:free"),
      chatOpenRouter("qwen/qwen3-next-80b-a3b-instruct:free"),
      chatHf("deepseek-ai/DeepSeek-V3.2:cheapest"),
      chatHf("zai-org/GLM-5:cheapest"),
      chatHf("Qwen/Qwen2.5-7B-Instruct:cheapest"),
      chatHf("google/gemma-3-27b-it:cheapest"),
      chatOpenRouter("openai/gpt-oss-20b:free"),
      chatOpenRouter("qwen/qwen3-235b-a22b:free"),
      chatOpenRouter("mistralai/mistral-small-3.1-24b-instruct:free"),
      chatOpenRouter("stepfun/step-3.5-flash:free"),
      chatOpenRouter("z-ai/glm-4.5-air:free"),
      chatOpenRouter("qwen/qwen3-4b:free"),
      chatOpenRouter("google/gemma-3-12b-it:free"),
      chatOpenRouter("google/gemma-3-4b-it:free"),
      chatGroq("llama-3.3-70b-versatile"),
      chatGroq("llama-3.1-8b-instant", "Common fast baseline for free-tier reliability."),
    ],
  },
  {
    type: "vision_chat",
    title: "Image + Text Understanding",
    seeds: [
      chatHf("Qwen/Qwen3.5-397B-A17B:cheapest", "Highest quality multimodal reasoning."),
      chatHf("moonshotai/Kimi-K2.5:cheapest"),
      chatHf("google/gemma-3-27b-it:cheapest"),
      chatHf("zai-org/GLM-4.5V:cheapest"),
      chatOpenRouter("qwen/qwen3-vl-235b-a22b-thinking"),
      chatOpenRouter("qwen/qwen3-vl-30b-a3b-thinking"),
      chatHf("zai-org/GLM-4.6V-Flash:cheapest"),
      chatHf("deepseek-ai/DeepSeek-OCR:cheapest"),
      chatHf("Qwen/Qwen3-32B:cheapest"),
      chatHf("Qwen/Qwen3-14B:cheapest"),
      chatHf("ServiceNow-AI/Apriel-1.6-15b-Thinker:cheapest"),
      chatOpenRouter("google/gemma-3-27b-it:free"),
      chatOpenRouter("nvidia/nemotron-nano-12b-v2-vl:free"),
      chatHf("Qwen/Qwen3-VL-8B-Instruct:cheapest"),
      chatHf("Qwen/Qwen3-VL-4B-Instruct:cheapest"),
      chatHf("Qwen/Qwen3-VL-2B-Instruct:cheapest"),
      chatOpenRouter("google/gemini-2.0-flash-exp:free"),
      chatOpenRouter("meta-llama/llama-4-scout:free"),
      chatOpenRouter("meta-llama/llama-4-maverick:free"),
      chatOpenRouter("openrouter/free", "Common baseline selector model for broad free access."),
    ],
  },
  {
    type: "image_generation",
    title: "Image Generation",
    seeds: [
      hfGeneric("Tongyi-MAI/Z-Image-Turbo", "hf_inference", "Strong quality/speed for text-to-image."),
      hfGeneric("black-forest-labs/FLUX.1-dev", "hf_inference"),
      hfGeneric("black-forest-labs/FLUX.1-schnell", "hf_inference"),
      hfGeneric("stabilityai/stable-diffusion-xl-base-1.0", "hf_inference"),
      hfGeneric("stable-diffusion-v1-5/stable-diffusion-v1-5", "hf_inference"),
      hfGeneric("crynux-network/sdxl-turbo", "hf_inference"),
      hfGeneric("tencent/HunyuanImage-3.0", "hf_inference"),
      hfGeneric("crynux-network/stable-diffusion-v1-5", "hf_inference"),
      hfGeneric("stabilityai/sd-turbo", "hf_inference"),
      hfGeneric("CompVis/stable-diffusion-v1-4", "hf_inference"),
      hfGeneric("stabilityai/sdxl-turbo", "hf_inference"),
      hfGeneric("lightx2v/Qwen-Image-Lightning", "hf_inference"),
      hfGeneric("SG161222/Realistic_Vision_V5.1_noVAE", "hf_inference"),
      hfGeneric("playgroundai/playground-v2.5-1024px-aesthetic", "hf_inference"),
      hfGeneric("cagliostrolab/animagine-xl-4.0", "hf_inference"),
      hfGeneric("stable-diffusion-v1-5/stable-diffusion-inpainting", "hf_inference"),
      hfGeneric("Tongyi-MAI/Z-Image", "hf_inference"),
      hfGeneric("h94/IP-Adapter-FaceID", "hf_inference"),
      hfGeneric("John6666/wai-nsfw-illustrious-v80-sdxl", "hf_inference"),
      hfGeneric("John6666/diving-illustrious-real-asian-v50-sdxl", "hf_inference"),
    ],
  },
  {
    type: "image_editing",
    title: "Image Editing / Transform",
    seeds: [
      hfGeneric("drbaph/Qwen-Image-Edit-2511-FP8", "hf_inference"),
      hfGeneric("Qwen/Qwen-Image-Edit-2511", "hf_inference"),
      hfGeneric("lightx2v/Qwen-Image-Edit-2511-Lightning", "hf_inference"),
      hfGeneric("autoweeb/Qwen-Image-Edit-2509-Photo-to-Anime", "hf_inference"),
      hfGeneric("FireRedTeam/FireRed-Image-Edit-1.0", "hf_inference"),
      hfGeneric("black-forest-labs/FLUX.2-dev", "hf_inference"),
      hfGeneric("black-forest-labs/FLUX.2-klein-4B", "hf_inference"),
      hfGeneric("timbrooks/instruct-pix2pix", "hf_inference"),
      hfGeneric("fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA", "hf_inference"),
      hfGeneric("lrzjason/Anything2Real", "hf_inference"),
      hfGeneric("Qwen/Qwen-Image-Edit-2509", "hf_inference"),
      hfGeneric("black-forest-labs/FLUX.2-klein-4b-fp8", "hf_inference"),
      hfGeneric("unsloth/Qwen-Image-Edit-2511-GGUF", "hf_inference"),
      hfGeneric("dx8152/Qwen-Edit-2509-Multiple-angles", "hf_inference"),
      hfGeneric("black-forest-labs/FLUX.2-klein-9B", "hf_inference"),
      hfGeneric("black-forest-labs/FLUX.1-Kontext-dev", "hf_inference"),
      hfGeneric("Qwen/Qwen-Image-Edit", "hf_inference"),
      hfGeneric("black-forest-labs/FLUX.2-klein-base-9B", "hf_inference"),
      hfGeneric("black-forest-labs/FLUX.2-klein-base-4B", "hf_inference"),
      hfGeneric("black-forest-labs/FLUX.2-klein-base-4b-fp8", "hf_inference"),
    ],
  },
  {
    type: "video_generation",
    title: "Video Generation",
    seeds: [
      hfGeneric("Lightricks/LTX-2", "hf_inference"),
      hfGeneric("Wan-AI/Wan2.2-I2V-A14B-Diffusers", "hf_inference"),
      hfGeneric("Lightricks/LTX-Video", "hf_inference"),
      hfGeneric("stabilityai/stable-video-diffusion-img2vid-xt", "hf_inference"),
      hfGeneric("Wan-AI/Wan2.1-I2V-14B-720P", "hf_inference"),
      hfGeneric("Wan-AI/Wan2.1-I2V-14B-720P-Diffusers", "hf_inference"),
      hfGeneric("Wan-AI/Wan2.1-I2V-14B-480P", "hf_inference"),
      hfGeneric("Wan-AI/Wan2.1-I2V-14B-480P-Diffusers", "hf_inference"),
      hfGeneric("lightx2v/Wan2.2-Distill-Loras", "hf_inference"),
      hfGeneric("QuantStack/Wan2.2-I2V-A14B-GGUF", "hf_inference"),
      hfGeneric("bullerwins/Wan2.2-I2V-A14B-GGUF", "hf_inference"),
      hfGeneric("city96/Wan2.1-I2V-14B-480P-gguf", "hf_inference"),
      hfGeneric("stabilityai/stable-video-diffusion-img2vid", "hf_inference"),
      hfGeneric("unsloth/LTX-2-GGUF", "hf_inference"),
      hfGeneric("OpenMOSS-Team/MOVA-360p", "hf_inference"),
      hfGeneric("tolgacangoz/Wan2.2-S2V-14B-Diffusers", "hf_inference"),
      hfGeneric("QuantStack/LTX-2-GGUF", "hf_inference"),
      hfGeneric("zai-org/CogVideoX-5b-I2V", "hf_inference"),
      hfGeneric("Wan-AI/Wan2.2-I2V-A14B", "hf_inference"),
      hfGeneric("nvidia/Cosmos-Predict2-2B-Video2World", "hf_inference"),
    ],
  },
  {
    type: "text_to_speech",
    title: "Text to Speech",
    seeds: [
      hfGeneric("hexgrad/Kokoro-82M", "tts"),
      hfGeneric("coqui/XTTS-v2", "tts"),
      hfGeneric("Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice", "tts"),
      hfGeneric("ResembleAI/chatterbox", "tts"),
      hfGeneric("SWivid/F5-TTS", "tts"),
      hfGeneric("microsoft/VibeVoice-Realtime-0.5B", "tts"),
      hfGeneric("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", "tts"),
      hfGeneric("parler-tts/parler-tts-mini-multilingual-v1.1", "tts"),
      hfGeneric("Qwen/Qwen3-TTS-12Hz-0.6B-Base", "tts"),
      {
        model: "edge-tts",
        provider: "ms-edge",
        endpoint: "tts",
        freeTier: "free_api",
        integrated: true,
        notes: "Already integrated in app runtime.",
      },
      hfGeneric("kenpath/svara-tts-v1", "tts"),
      hfGeneric("myshell-ai/MeloTTS-English", "tts"),
      hfGeneric("Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice", "tts"),
      hfGeneric("bosonai/higgs-audio-v2-generation-3B-base", "tts"),
      hfGeneric("myshell-ai/MeloTTS-Chinese", "tts"),
      hfGeneric("kyutai/tts-0.75b-en-public", "tts"),
      hfGeneric("microsoft/VibeVoice-1.5B", "tts"),
      hfGeneric("sesame/csm-1b", "tts"),
      hfGeneric("facebook/mms-tts-eng", "tts"),
      hfGeneric("myshell-ai/MeloTTS-Spanish", "tts"),
    ],
  },
  {
    type: "speech_to_text",
    title: "Speech to Text (ASR)",
    seeds: [
      hfGeneric("openai/whisper-large-v3", "asr"),
      hfGeneric("openai/whisper-large-v3-turbo", "asr"),
      {
        model: "whisper-large-v3-turbo",
        provider: "groq",
        endpoint: "asr",
        freeTier: "free_with_limits",
        integrated: true,
        notes: "Already integrated in app runtime.",
      },
      hfGeneric("openai/whisper-small", "asr"),
      hfGeneric("facebook/wav2vec2-base-960h", "asr"),
      hfGeneric("argmaxinc/whisperkit-coreml", "asr"),
      hfGeneric("jonatasgrosman/wav2vec2-large-xlsr-53-russian", "asr"),
      hfGeneric("jonatasgrosman/wav2vec2-large-xlsr-53-portuguese", "asr"),
      hfGeneric("jonatasgrosman/wav2vec2-large-xlsr-53-polish", "asr"),
      hfGeneric("pyannote/speaker-diarization-3.1", "asr"),
      hfGeneric("MahmoudAshraf/mms-300m-1130-forced-aligner", "asr"),
      hfGeneric("jonatasgrosman/wav2vec2-large-xlsr-53-dutch", "asr"),
      hfGeneric("jonatasgrosman/wav2vec2-large-xlsr-53-greek", "asr"),
      hfGeneric("jonatasgrosman/wav2vec2-large-xlsr-53-arabic", "asr"),
      hfGeneric("jonatasgrosman/wav2vec2-large-xlsr-53-hungarian", "asr"),
      hfGeneric("anuragshas/wav2vec2-large-xlsr-53-telugu", "asr"),
      hfGeneric("Khalsuu/filipino-wav2vec2-l-xls-r-300m-official", "asr"),
      hfGeneric("kingabzpro/wav2vec2-large-xls-r-300m-Urdu", "asr"),
      hfGeneric("jonatasgrosman/wav2vec2-large-xlsr-53-japanese", "asr"),
      hfGeneric("Harveenchadha/vakyansh-wav2vec2-tamil-tam-250", "asr"),
    ],
  },
  {
    type: "ocr",
    title: "OCR / Document Vision",
    seeds: [
      hfGeneric("deepseek-ai/DeepSeek-OCR", "hf_inference"),
      hfGeneric("deepseek-ai/DeepSeek-OCR-2", "hf_inference"),
      hfGeneric("tencent/HunyuanOCR", "hf_inference"),
      hfGeneric("microsoft/Florence-2-large", "hf_inference"),
      hfGeneric("Qwen/Qwen3-VL-235B-A22B-Thinking", "hf_inference"),
      hfGeneric("Qwen/Qwen3-VL-30B-A3B-Instruct", "hf_inference"),
      hfGeneric("Qwen/Qwen3-VL-8B-Instruct", "hf_inference"),
      hfGeneric("Qwen/Qwen3-VL-4B-Instruct", "hf_inference"),
      hfGeneric("Qwen/Qwen3-VL-2B-Instruct", "hf_inference"),
      hfGeneric("Qwen/Qwen2.5-VL-7B-Instruct", "hf_inference"),
      hfGeneric("Qwen/Qwen2.5-VL-3B-Instruct", "hf_inference"),
      hfGeneric("Qwen/Qwen2-VL-7B-Instruct", "hf_inference"),
      hfGeneric("Qwen/Qwen2-VL-2B-Instruct", "hf_inference"),
      hfGeneric("llava-hf/llava-1.5-7b-hf", "hf_inference"),
      hfGeneric("vikhyatk/moondream2", "hf_inference"),
      hfGeneric("OpenGVLab/InternVL2-2B", "hf_inference"),
      hfGeneric("OpenGVLab/InternVL2-1B", "hf_inference"),
      hfGeneric("microsoft/Phi-3.5-vision-instruct", "hf_inference"),
      hfGeneric("Salesforce/blip2-opt-2.7b", "hf_inference"),
      hfGeneric("nvidia/Llama-3.1-Nemotron-Nano-VL-8B-V1", "hf_inference"),
    ],
  },
  {
    type: "embeddings",
    title: "Embeddings / Similarity",
    seeds: [
      hfGeneric("sentence-transformers/all-MiniLM-L6-v2", "embeddings"),
      hfGeneric("sentence-transformers/all-mpnet-base-v2", "embeddings"),
      hfGeneric("BAAI/bge-m3", "embeddings"),
      hfGeneric("sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2", "embeddings"),
      hfGeneric("sentence-transformers/paraphrase-multilingual-mpnet-base-v2", "embeddings"),
      hfGeneric("sentence-transformers/multi-qa-mpnet-base-dot-v1", "embeddings"),
      hfGeneric("nomic-ai/nomic-embed-text-v1.5", "embeddings"),
      hfGeneric("sentence-transformers/all-MiniLM-L12-v2", "embeddings"),
      hfGeneric("sentence-transformers/LaBSE", "embeddings"),
      hfGeneric("sentence-transformers/paraphrase-MiniLM-L6-v2", "embeddings"),
      hfGeneric("nomic-ai/nomic-embed-text-v1", "embeddings"),
      hfGeneric("intfloat/multilingual-e5-base", "embeddings"),
      hfGeneric("intfloat/multilingual-e5-small", "embeddings"),
      hfGeneric("thenlper/gte-base", "embeddings"),
      hfGeneric("intfloat/e5-large-v2", "embeddings"),
      hfGeneric("google/embeddinggemma-300m", "embeddings"),
      hfGeneric("sentence-transformers/paraphrase-mpnet-base-v2", "embeddings"),
      hfGeneric("Alibaba-NLP/gte-large-en-v1.5", "embeddings"),
      hfGeneric("Snowflake/snowflake-arctic-embed-l-v2.0", "embeddings"),
      hfGeneric("answerdotai/JaColBERTv2.5", "embeddings"),
    ],
  },
  {
    type: "uncensored",
    title: "Uncensored / Rogue / Creative",
    seeds: [
      chatOpenRouter("nousresearch/hermes-3-llama-3.1-405b:free", "Best-in-class uncensored reasoning model."),
      chatOpenRouter("cognitivecomputations/dolphin-mistral-24b-venice-edition:free", "Fast, totally uncensored variant of Mistral."),
      chatOpenRouter("sao10k/l3.3-euryale-70b", "Highly creative and uncensored RP/Story model."),
      chatOpenRouter("cognitivecomputations/dolphin-mixtral-8x7b", "The classic uncensored MoE baseline."),
      chatOpenRouter("sophosympatheia/rogue-rose-103b-v0.8", "Vast knowledge with zero moralizing filters."),
      chatOpenRouter("nousresearch/hermes-3-llama-3.1-405b"),
      chatOpenRouter("nousresearch/nous-hermes-2-mixtral-8x7b-dpo"),
      chatOpenRouter("huggingfaceh4/zephyr-orpo-141b-A35b-v0.1"),
      chatOpenRouter("mistralai/mistral-small-3.1-24b-instruct:free"),
      chatOpenRouter("qwen/qwen3-vl-235b-a22b-thinking"),
      chatOpenRouter("qwen/qwen3-vl-30b-a3b-thinking"),
      chatOpenRouter("openai/gpt-oss-120b:free"),
      chatOpenRouter("openai/gpt-oss-20b:free"),
      chatOpenRouter("qwen/qwen3-coder:free"),
      chatOpenRouter("stepfun/step-3.5-flash:free"),
      chatOpenRouter("google/gemma-3-27b-it:free"),
      chatOpenRouter("google/gemma-3-12b-it:free"),
      chatOpenRouter("google/gemma-3-4b-it:free"),
      chatGroq("llama-3.3-70b-versatile"),
      chatGroq("llama-3.1-8b-instant"),
    ],
  },
];

function buildGroup(type: ContentModelType, title: string, seeds: ModelSeed[]): ContentModelGroup {
  if (seeds.length > MODELS_PER_CATEGORY) {
    seeds = seeds.slice(0, MODELS_PER_CATEGORY);
  } else if (seeds.length < MODELS_PER_CATEGORY) {
    console.warn(`Category ${type} contains ${seeds.length} models, expected ${MODELS_PER_CATEGORY}.`);
  }

  const models: RankedContentModel[] = seeds.map((seed, index) => ({
    rank: index + 1,
    model: seed.model,
    provider: seed.provider,
    endpoint: seed.endpoint,
    freeTier: seed.freeTier || (seed.provider === "openrouter" ? "free_api" : "free_with_limits"),
    integrated: Boolean(seed.integrated),
    notes: seed.notes || "",
  }));

  return {
    type,
    title,
    bestModel: models[0]?.model || "",
    models,
  };
}

const CATALOG: ContentModelGroup[] = seedGroups.map((group) => buildGroup(group.type, group.title, group.seeds));

const CHAT_CATEGORY_ORDER: Record<ContentModelType, number> = {
  reasoning: 0,
  general_text: 1,
  coding: 2,
  vision_chat: 3,
  image_generation: 99,
  image_editing: 99,
  video_generation: 99,
  text_to_speech: 99,
  speech_to_text: 99,
  ocr: 99,
  embeddings: 99,
  uncensored: 1,
};

const CHAT_PROVIDER_ORDER: Record<string, number> = {
  "huggingface-router": 0,
  openrouter: 1,
  groq: 2,
};

function effectivePlan(plan: PlanId, buildType: BuildType): PlanId {
  return buildType === "personal" ? "godmode" : plan;
}

function getUnlockThreshold(plan: PlanId, buildType: BuildType): number {
  const finalPlan = effectivePlan(plan, buildType);
  const unlockedCount = MODEL_ACCESS_UNLOCK_COUNTS[finalPlan] || MODEL_ACCESS_UNLOCK_COUNTS.free;
  return Math.max(1, MODELS_PER_CATEGORY - unlockedCount + 1);
}

function isUnlockedByRank(rank: number, plan: PlanId, buildType: BuildType): boolean {
  if (buildType === "personal") return true;
  const threshold = getUnlockThreshold(plan, buildType);
  return rank >= threshold;
}

export function getTopFreeModelsByType(): ContentModelGroup[] {
  return CATALOG.map((group) => ({
    ...group,
    models: [...group.models],
  }));
}

export function getTopFreeModelForType(type: ContentModelType): RankedContentModel | null {
  const group = CATALOG.find((entry) => entry.type === type);
  if (!group || group.models.length === 0) return null;
  return group.models[0];
}

export function getGlobalRankedChatModelList(): string[] {
  type ChatRankStats = {
    model: string;
    bestRank: number;
    rankSum: number;
    appearances: number;
    bestCategoryOrder: number;
    bestProviderOrder: number;
  };

  const stats = new Map<string, ChatRankStats>();
  const chatGroups = CATALOG.filter((group) => CHAT_CATEGORY_TYPES.includes(group.type));

  for (const group of chatGroups) {
    const categoryOrder = CHAT_CATEGORY_ORDER[group.type] ?? 99;
    for (const model of group.models) {
      if (model.endpoint !== "chat_completions" || !model.integrated) continue;
      const providerOrder = CHAT_PROVIDER_ORDER[model.provider] ?? 99;
      const existing = stats.get(model.model);
      if (!existing) {
        stats.set(model.model, {
          model: model.model,
          bestRank: model.rank,
          rankSum: model.rank,
          appearances: 1,
          bestCategoryOrder: categoryOrder,
          bestProviderOrder: providerOrder,
        });
        continue;
      }

      existing.bestRank = Math.min(existing.bestRank, model.rank);
      existing.rankSum += model.rank;
      existing.appearances += 1;
      existing.bestCategoryOrder = Math.min(existing.bestCategoryOrder, categoryOrder);
      existing.bestProviderOrder = Math.min(existing.bestProviderOrder, providerOrder);
    }
  }

  return Array.from(stats.values())
    .sort((a, b) => {
      if (a.bestRank !== b.bestRank) return a.bestRank - b.bestRank;
      const aAvg = a.rankSum / Math.max(1, a.appearances);
      const bAvg = b.rankSum / Math.max(1, b.appearances);
      if (aAvg !== bAvg) return aAvg - bAvg;
      if (a.bestCategoryOrder !== b.bestCategoryOrder) return a.bestCategoryOrder - b.bestCategoryOrder;
      if (a.bestProviderOrder !== b.bestProviderOrder) return a.bestProviderOrder - b.bestProviderOrder;
      if (a.appearances !== b.appearances) return b.appearances - a.appearances;
      return a.model.localeCompare(b.model);
    })
    .map((item) => item.model);
}

export function getTieredContentModelCatalog(plan: PlanId, buildType: BuildType): TieredContentModelGroup[] {
  return CATALOG.map((group) => {
    const models = group.models.map((model) => ({
      ...model,
      unlocked: isUnlockedByRank(model.rank, plan, buildType),
    }));
    const unlockedCount = models.filter((model) => model.unlocked).length;
    return {
      type: group.type,
      title: group.title,
      bestModel: group.bestModel,
      models,
      unlockedCount,
      lockedCount: models.length - unlockedCount,
    };
  });
}

export function getUnlockedContentModels(
  plan: PlanId,
  buildType: BuildType,
  options: {
    categories?: ContentModelType[];
    endpoint?: ContentModelEndpoint;
    integratedOnly?: boolean;
  } = {},
): RankedContentModel[] {
  const categories = options.categories;
  const endpoint = options.endpoint;
  const integratedOnly = Boolean(options.integratedOnly);

  const tiered = getTieredContentModelCatalog(plan, buildType);
  const seen = new Set<string>();
  const output: RankedContentModel[] = [];

  for (const group of tiered) {
    if (categories && categories.length > 0 && !categories.includes(group.type)) continue;

    for (const model of group.models) {
      if (!model.unlocked) continue;
      if (endpoint && model.endpoint !== endpoint) continue;
      if (integratedOnly && !model.integrated) continue;
      if (seen.has(model.model)) continue;
      seen.add(model.model);
      const { unlocked: _unlocked, ...row } = model;
      output.push(row);
    }
  }

  return output;
}

export function getUnlockedChatModelIdsForTier(plan: PlanId, buildType: BuildType): Set<string> {
  const rows = getUnlockedContentModels(plan, buildType, {
    categories: CHAT_CATEGORY_TYPES,
    endpoint: "chat_completions",
    integratedOnly: true,
  });
  return new Set(rows.map((row) => row.model));
}

export function getUnlockedRankedChatModelsForTier(plan: PlanId, buildType: BuildType): string[] {
  if (buildType === "personal") return getGlobalRankedChatModelList();
  const allowed = getUnlockedChatModelIdsForTier(plan, buildType);
  return getGlobalRankedChatModelList().filter((model) => allowed.has(model));
}

export function isChatModelAllowedForTier(model: string, plan: PlanId, buildType: BuildType): boolean {
  const normalized = String(model || "").trim();
  if (!normalized) return false;
  if (normalized === "auto") return true;
  if (buildType === "personal") return true;
  return getUnlockedChatModelIdsForTier(plan, buildType).has(normalized);
}

export function getBestUnlockedChatModelForTier(plan: PlanId, buildType: BuildType): string {
  const ranked = getUnlockedRankedChatModelsForTier(plan, buildType);
  return ranked[0] || "llama-3.1-8b-instant";
}
