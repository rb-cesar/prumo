/** Ícones de traço do Design System Prumo (grade de 24, traço de 1,8). Aqui só os que o app já usa. */
const ICON_PATHS = {
  check: '<path d="m6 12.5 4 4 8-9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  today:
    '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  tasks: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.3 2.4 2.4 4.6-5"/>',
  money:
    '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3.5"/><rect x="3.5" y="8" width="17" height="12" rx="2.5"/><circle cx="16.5" cy="14" r="1.2"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  calendar:
    '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  flag: '<path d="M6 21V4M6 5h11l-2.5 4L17 13H6"/>',
  flows:
    '<rect x="7" y="3" width="10" height="6" rx="2"/><path d="M12 9v5"/><path d="m8 16 4-2 4 2-4 5.5z"/>',
  pencil:
    '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z"/><path d="m13.5 7 3.5 3.5"/>',
  undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5.5 5.5 0 0 1 0 11h-3"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  chat: '<path d="M20 14.5a2.5 2.5 0 0 1-2.5 2.5H9l-5 4V6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5z"/><path d="M8.5 9h7M8.5 12.5h4.5"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  history:
    '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.8v4.7h4.7"/><path d="M12 7.5V12l3 2"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
  filter: '<path d="M4 5h16l-6.2 7.2v5.3L10.2 19.5v-7.3z"/>',
  map: '<path d="M4 7h6M4 12h6M4 17h6M14 7h6M14 12h6M14 17h6M11 12h2"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  split:
    '<path d="M12 3.5V8M12 8c0 6-6 4-6 11M12 8c0 6 6 4 6 11M3.5 16.5 6 19l2.5-2.5M15.5 16.5 18 19l2.5-2.5"/>',
  code: '<path d="M9 7.5 4.5 12 9 16.5M15 7.5l4.5 4.5-4.5 4.5"/>',
  github:
    '<circle cx="7" cy="6" r="2.5"/><circle cx="7" cy="18" r="2.5"/><circle cx="17" cy="8" r="2.5"/><path d="M7 8.5v7M17 10.5c0 4-5 3.5-9.5 5.5"/>',
  sheet:
    '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 9.5h16M4 15h16M10 9.5V20"/>',
  file: '<path d="M6 3.5h8L19 8.5v12H6zM14 3.5v5h5M9 13h7M9 16.5h5"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4"/>',
  entry: '<path d="M4 12h10M10 8l4 4-4 4M18 5v14"/>',
  treatment: '<path d="m12 4 8 8-8 8-8-8z"/>',
  exit: '<path d="M6 5v14M10 12h10M16 8l4 4-4 4"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  trash: '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.5 11v5M13.5 11v5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  fit: '<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>',
  alert: '<path d="M12 7v6M12 16.8v.1"/>',
  contrast: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M12 8h6.5M12 12h8.5M12 16h6.5"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};

export type IconName = keyof typeof ICON_PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: caminhos fixos deste arquivo, sem entrada de usuário
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] }}
    />
  );
}
