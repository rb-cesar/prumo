import type { FormEvent } from "react";
import { Icon } from "@/app/components/atoms/icon";

type ComposerProps = {
  text: string;
  placeholder: string;
  isSending: boolean;
  onChange: (text: string) => void;
  onSend: () => void;
  onStop: () => void;
};

/** Caixa de texto comum (BR-C10): digitar ou ditar pelo teclado, e nada é enviado sozinho. */
export function Composer({
  text,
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
  );
}
