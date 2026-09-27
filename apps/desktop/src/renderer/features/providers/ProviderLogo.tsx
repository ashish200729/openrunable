import { SlidersHorizontal } from 'lucide-react';
import type { ProviderPreset } from '@openrunable/contracts/providers';
import openai from '../../assets/provider-logos/openai.svg?url';
import anthropic from '../../assets/provider-logos/anthropic.svg?url';
import gemini from '../../assets/provider-logos/gemini.svg?url';
import openrouter from '../../assets/provider-logos/openrouter.svg?url';
import groq from '../../assets/provider-logos/groq.svg?url';
import mistral from '../../assets/provider-logos/mistral.svg?url';
import deepseek from '../../assets/provider-logos/deepseek.svg?url';
import xai from '../../assets/provider-logos/xai.svg?url';
import together from '../../assets/provider-logos/together.svg?url';
import fireworks from '../../assets/provider-logos/fireworks.svg?url';
import cerebras from '../../assets/provider-logos/cerebras.svg?url';
import ollama from '../../assets/provider-logos/ollama.svg?url';
import deepgram from '../../assets/provider-logos/deepgram.svg?url';

const marks: Partial<Record<ProviderPreset, string>> = {
  openai, anthropic, gemini, openrouter, groq, mistral, deepseek,
  xai, together, fireworks, cerebras, ollama, deepgram,
};

export function ProviderLogo({ preset, name, size = 'normal' }: { preset: ProviderPreset; name: string; size?: 'normal' | 'large' }) {
  return <span className={`flex shrink-0 items-center justify-center rounded-xl border border-border bg-white ${size === 'large' ? 'size-14' : 'size-11'}`} aria-hidden="true">
    {marks[preset] ? <img src={marks[preset]} alt="" className={size === 'large' ? 'size-8 object-contain' : 'size-6 object-contain'} /> : <SlidersHorizontal className="size-5" aria-label={name} />}
  </span>;
}
