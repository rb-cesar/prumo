"""O que o treino e as respostas precisam fazer do mesmo jeito."""

import torch
from transformers import AutoTokenizer, Qwen3_5ForConditionalGeneration

END_OF_ANSWER = "<|im_end|>"

# Só as camadas lineares de texto aprendem. A parte de imagem não é usada, e a convolução
# que existe dentro de linear_attn não aceita este tipo de treino.
TEXT_LAYERS = (
    r"model\.language_model\.layers\.\d+\."
    r"(linear_attn\.(in_proj_qkv|in_proj_z|in_proj_b|in_proj_a|out_proj)"
    r"|self_attn\.(q_proj|k_proj|v_proj|o_proj)"
    r"|mlp\.(gate_proj|up_proj|down_proj))"
)


def load_tokenizer(model_folder):
    return AutoTokenizer.from_pretrained(model_folder)


def load_model(model_folder):
    return Qwen3_5ForConditionalGeneration.from_pretrained(
        model_folder, dtype=torch.bfloat16, device_map="cuda"
    )


def prompt_ids(tokenizer, messages):
    """O texto que o modelo lê antes de responder. É o mesmo no treino e no uso."""
    text = tokenizer.apply_chat_template(
        messages, tokenize=False, add_generation_prompt=True, enable_thinking=False
    )
    return tokenizer(text, add_special_tokens=False).input_ids
