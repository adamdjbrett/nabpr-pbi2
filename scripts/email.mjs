// Philip Renich's entity encoding, comment split, and hidden subdomain.
const entities = (value) => Array.from(value, (character) => `&#${character.codePointAt(0)};`).join("");

export function emailLink(address) {
  const [local, host] = address.trim().split("@");
  const dot = host.indexOf(".");
  return `<a class="email-link" data-email-link data-pagefind-ignore href="mailto:${address}">${local}@<span hidden>email.</span>${host.slice(0, dot)}<!--.example-->${host.slice(dot)}</a>`;
}

export function encodeEmailLinks(html) {
  // Run after HTML image processing, which serializes decoded HTML entities.
  return html.replace(/<a\b([^>]*\bdata-email-link[^>]*)>(.*?)<\/a>/gs, (_, attributes, text) => {
    const href = attributes.replace(/ href="([^"]+)"/, (_, value) => ` href="${entities(value)}"`);
    const label = text.replace(/<[^>]+>|[^<]+/g, (part) => part.startsWith("<") ? part : entities(part));
    return `<a${href.replace(/ data-email-link(?:="")?/, "")}>${label}</a>`;
  });
}
