import { SlidersHorizontal } from 'lucide-react';
import type { ProviderPreset } from '@openrunable/contracts/providers';
import { cn } from '@openrunable/ui/lib/utils';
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
  openai,
  anthropic,
  gemini,
  openrouter,
  groq,
  mistral,
  deepseek,
  xai,
  together,
  fireworks,
  cerebras,
  ollama,
  deepgram,
};

interface ProviderLogoProps {
  preset: ProviderPreset;
  size?: 'normal' | 'large';
}

/** Decorative: the provider name always appears as text beside the mark. */
export function ProviderLogo({ preset, size = 'normal' }: ProviderLogoProps) {
  const mark = marks[preset];
  const markSize = size === 'large' ? 'size-6' : 'size-5';
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-md border border-border bg-card',
        size === 'large' ? 'size-11' : 'size-9',
      )}
    >
      {mark
        ? <img src={mark} alt="" className={cn(markSize, 'object-contain')} />
        : <SlidersHorizontal className={markSize} strokeWidth={1.8} />}
    </span>
  );
}
