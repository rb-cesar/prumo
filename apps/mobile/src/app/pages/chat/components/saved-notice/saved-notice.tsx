import { Icon } from "@/app/components/atoms/icon";
import type { SavedView } from "./saved-notice.mapper";

export function SavedNotice({ saved }: { saved: SavedView }) {
  return (
    <>
      <div className="chat-saved" role="status">
        <Icon name="check" size={22} />
        <div>
          <strong>{saved.title}</strong>
          {saved.lines.map((line, position) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lista fixa, e linhas podem repetir
            <div key={position} className="small">
              {line}
            </div>
          ))}
        </div>
      </div>
      <p className="small muted">{saved.undoHint}</p>
    </>
  );
}
