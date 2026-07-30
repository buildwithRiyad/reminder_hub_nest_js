const HTML_ESCAPE_CHARACTERS: Readonly<Record<string, string>> = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

const TELEGRAM_MARKDOWN_V2_SPECIAL_CHARACTERS = /[_*[\]()~`>#+\-=|{}.!\\]/gu;

export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/gu,
    (character) => HTML_ESCAPE_CHARACTERS[character] ?? character,
  );
}

export function escapeTelegramMarkdownV2(value: string): string {
  return value.replace(
    TELEGRAM_MARKDOWN_V2_SPECIAL_CHARACTERS,
    (character) => `\\${character}`,
  );
}
