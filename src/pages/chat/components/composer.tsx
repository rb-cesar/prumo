import { type FormEvent, useState } from "react";
import { Icon } from "../../../shared/components/icon";

type ComposerProps = {
  placeholder: string;
  isBusy: boolean;
  /** Devolve `true` quando o texto foi recebido. */
  onSend: (text: string) => Promise<boolean>;
};

/** Caixa de texto comum (BR-C10): digitar ou ditar pelo teclado, e nada é enviado sozinho. */
export function Composer({ placeholder, isBusy, onSend }: ComposerProps) {
  const [text, setText] = useState("");
  const canSend = text.trim() !== "" && !isBusy;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (canSend && (await onSend(text))) setText("");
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
        onChange={(event) => setText(event.target.value)}
      />
      <button className="chat-send" type="submit" aria-label="Enviar" disabled={!canSend}>
        <Icon name="arrowUp" size={22} />
      </button>
    </form>
  );
}
