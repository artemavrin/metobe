import claude from "@lobehub/icons-static-svg/icons/claude-color.svg";
import deepseek from "@lobehub/icons-static-svg/icons/deepseek-color.svg";
import gemini from "@lobehub/icons-static-svg/icons/gemini-color.svg";
import meta from "@lobehub/icons-static-svg/icons/meta-color.svg";
import mistral from "@lobehub/icons-static-svg/icons/mistral-color.svg";
import ollama from "@lobehub/icons-static-svg/icons/ollama.svg";
import openai from "@lobehub/icons-static-svg/icons/openai.svg";
import qwen from "@lobehub/icons-static-svg/icons/qwen-color.svg";

import { MODELS_LABEL } from "@/content/site";

// Logos of the providers whose models Metobe works with (@lobehub/icons-static-svg, MIT). Every one is drawn as a
// mask in one quiet colour: a row of brand colours would shout louder than the page's own accent.
type Asset = { src: string } | string;
const url = (asset: Asset) => (typeof asset === "string" ? asset : asset.src);

const MODELS = [
  { logo: openai, name: "OpenAI" },
  { logo: claude, name: "Claude" },
  { logo: gemini, name: "Gemini" },
  { logo: deepseek, name: "DeepSeek" },
  { logo: qwen, name: "Qwen" },
  { logo: mistral, name: "Mistral" },
  { logo: meta, name: "Llama" },
  { logo: ollama, name: "Ollama" },
] as const;

export const ModelsStrip = () => (
  <section aria-labelledby="models-label" className="border-y" id="models">
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <p className="text-muted-foreground text-sm" id="models-label">
        {MODELS_LABEL}
      </p>
      <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 lg:flex lg:justify-between">
        {MODELS.map(({ logo, name }) => (
          <li
            className="text-foreground/80 flex items-center gap-2.5"
            key={name}
          >
            <span
              aria-hidden
              className="bg-foreground/70 block size-6 shrink-0"
              style={{
                WebkitMask: `url(${url(logo)}) center / contain no-repeat`,
                mask: `url(${url(logo)}) center / contain no-repeat`,
              }}
            />
            <span className="text-[15px] font-medium tracking-tight">
              {name}
            </span>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
