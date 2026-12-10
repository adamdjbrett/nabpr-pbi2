import { load } from "cheerio";

const [source, target] = process.argv.slice(2).map((value) => new URL(value));
if (source?.origin !== "https://pbi.nabpr.org" || target?.protocol !== "https:") {
  throw new Error("Supply a published pbi.nabpr.org source URL and an HTTPS target URL.");
}

const sourceResponse = await fetch(source, { signal: AbortSignal.timeout(10000) });
if (!sourceResponse.ok) throw new Error(`Source returned HTTP ${sourceResponse.status}.`);
const sourceHTML = load(await sourceResponse.text());
if (!sourceHTML("a[href]").toArray().some((link) => new URL(link.attribs.href, sourceResponse.url).href === target.href)) {
  throw new Error("The published source page must link to the target.");
}

const targetResponse = await fetch(target, { signal: AbortSignal.timeout(10000) });
if (!targetResponse.ok) throw new Error(`Target returned HTTP ${targetResponse.status}.`);
const header = targetResponse.headers.get("link") ?? "";
const advertised = header.match(/<([^>]+)>\s*;[^<]*?\brel="?webmention(?:[";,\s]|$)/i)?.[1];
const targetHTML = load(await targetResponse.text());
const endpoint = advertised || targetHTML('link[rel~="webmention"], a[rel~="webmention"]').first().attr("href");
if (!endpoint) throw new Error("The target does not advertise a Webmention endpoint.");

const receiver = new URL(endpoint, targetResponse.url);
if (receiver.protocol !== "https:") throw new Error("The Webmention endpoint must use HTTPS.");
const response = await fetch(receiver, {
  method: "POST",
  body: new URLSearchParams({ source: source.href, target: target.href }),
  signal: AbortSignal.timeout(10000),
});
if (!response.ok) throw new Error(`Webmention receiver returned HTTP ${response.status}.`);
console.log(`Webmention accepted by ${receiver.host} (HTTP ${response.status}).`);
