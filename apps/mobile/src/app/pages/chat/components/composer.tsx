import type { ChatMode } from "@prumo/shared/schemas/chat.schema";
import type { FormEvent } from "react";
import { Icon } from "@/app/components/atoms/icon";
import { Segmented } from "@/app/components/molecules/segmented";
import { MODE_OPTIONS } from "@/app/pages/chat/chat-mode";

type ComposerProps = {
  text: string;
  mode: ChatMode;
  onChooseMode: (mode: ChatMode) => void;
  placeholder: string;
  isSending: boolean;
  onChange: (text: string) => void;
  onSend: () => void;
  onStop: () => void;
};

/** Box flutuante: o que fazer e a caixa de texto comum (BR-C10); nada é enviado sozinho. */
export function Composer({
  text,
  mode,
  onChooseMode,
  placeholder,
  isSending,
  onChange,
  onSend,
  onStop,
}: ComposerProps) {
  function submit(event: FormEvent) {
    event.preventDefault();
    onSend();
  }

  return (
    <div className="chat-float">
      <Segmented
        kind="choice"
        label="O que fazer"
        options={MODE_OPTIONS}
        value={mode}
        onChange={onChooseMode}
      />
      <form className="chat-composer" onSubmit={submit}>
        <input
          className="input grow"
          type="text"
          aria-label="Mensagem"
          autoComplete="off"
          enterKeyHint="send"
          placeholder={placeholder}
          value={text}
          onChange={(event) => onChange(event.target.value)}
        />
        {isSending ? (
          <button className="chat-send" type="button" aria-label="Parar" onClick={onStop}>
            <Icon name="stop" size={22} />
          </button>
        ) : (
          <button
            className="chat-send"
            type="submit"
            aria-label="Enviar"
            disabled={text.trim() === ""}
          >
            <Icon name="arrowUp" size={22} />
          </button>
        )}
      </form>
    </div>
  );
}
