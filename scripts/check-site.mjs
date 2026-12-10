import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { load } from "cheerio";

const output = process.argv[2] ?? "_site";
const domain = "https://pbi.nabpr.org";
const files = new Set(readdirSync(output, { recursive: true }).filter((path) => statSync(join(output, path)).isFile()));
const read = (path) => readFileSync(join(output, path), "utf8");
const documentAt = (path) => load(read(path));
const home = read("index.html");
assert.ok(!home.includes("<!--"), "Homepage contains an HTML comment");
assert.ok([...home.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].every((match) => !match[1].includes("/*")));
assert.equal(load(home)('link[href="/assets/css/main.css"], link[href="/assets/css/dark.css"]').length, 0,
  "Homepage requests the full theme stylesheets alongside its inline CSS");
assert.ok(read("assets/css/main.css").includes("Copyright 2013-2020 Michael Rose"));
const redirects = new Map(read("_redirects").trim().split("\n").map((line) => line.trim().split(/\s+/)));
const pages = [...files].filter((path) => path.endsWith(".html"));
const documents = new Map(pages.map((path) => [path, documentAt(path)]));
const isbnList = ["9780881466492", "9780881467253", "9780881467710", "9780881468366", "9780881469271", "9798897360567"];

function fileAt(route) {
  const path = decodeURIComponent(route).replace(/^\/+/, "");
  const index = path.replace(/\/?$/, "/index.html").replace(/^\//, "");
  return files.has(path) ? path : index;
}

function checkLink(value, page, base) {
  assert.ok(value, `Empty link or resource in ${page}`);
  const url = new URL(value, base);
  if (url.origin !== domain) return;
  const target = fileAt(redirects.get(url.pathname) ?? url.pathname);
  assert.ok(files.has(target), `${page} links to missing ${url.pathname}`);
  if (!url.hash) return;
  const id = decodeURIComponent(url.hash.slice(1));
  if (documents.has(target)) {
    assert.ok(documents.get(target)("[id],a[name]").toArray().some((node) => id === (node.attribs.id || node.attribs.name)),
      `${page} links to missing fragment ${url.hash} in ${target}`);
  } else if (target.endsWith(".svg")) {
    assert.ok(load(read(target), { xml: true })(`symbol[id="${id}"]`).length, `Missing sprite symbol ${id}`);
  }
}

for (const [path, $] of documents) {
  const canonical = $('link[rel="canonical"]').attr("href");
  assert.ok(canonical, `Missing canonical URL in ${path}`);
  assert.equal($('meta[name="generator"]').attr("content"), "Build Awesome 4.0.0-alpha.12");
  assert.equal(new Set($("[id]").toArray().map((node) => node.attribs.id)).size, $("[id]").length, `Duplicate id in ${path}`);
  assert.equal($("h1").length, 1, `Expected one page title in ${path}`);
  assert.equal($(".page__footer .external-icon").length, 0, `Unexpected footer offsite arrow in ${path}`);
  assert.equal($('a').filter((_, node) => /^(learn more|click here|read more)$/i.test($(node).text().trim())).length, 0);
  const graph = JSON.parse($('script[type="application/ld+json"]').text())["@graph"];
  assert.ok(graph.some((entry) => entry["@id"] === "https://nabpr.org#organization"));

  for (const element of $("[href], [src], [action], [srcset]").toArray()) {
    for (const attribute of ["href", "src", "action"]) {
      if (Object.hasOwn(element.attribs, attribute)) checkLink(element.attribs[attribute], path, canonical);
    }
    if (element.attribs.srcset) {
      for (const item of element.attribs.srcset.split(",")) checkLink(item.trim().split(/\s+/)[0], path, canonical);
    }
  }

  for (const image of $("img").toArray()) {
    assert.ok(image.attribs.src.endsWith(".webp"), `Expected WebP in ${path}`);
    assert.ok(Object.hasOwn(image.attribs, "alt"), `Missing alt attribute in ${path}`);
    if (!Object.hasOwn(image.attribs, "hidden")) {
      assert.ok(Number(image.attribs.width) > 0 && Number(image.attribs.height) > 0, `Missing dimensions in ${path}`);
    }
  }
}

for (const [from, to] of redirects) {
  assert.ok(files.has(fileAt(to)), `Legacy redirect ${from} has no destination`);
  assert.ok(read(".htaccess").split("\n").includes(`Redirect 301 ${from} ${to}`));
}
const $sitemap = load(read("sitemap.xml"), { xml: true });
for (const url of $sitemap("loc").toArray()) {
  checkLink($sitemap(url).text(), "sitemap.xml", domain);
}

const isbnRoutes = isbnList.map((isbn) => `/books/${isbn}/`);
const $books = documents.get("books/index.html");
const $about = documents.get("about/index.html");
assert.deepEqual($books(".book-grid h2 a").toArray().map((element) => element.attribs.href).sort(), isbnRoutes);
assert.deepEqual($about(".book-gallery a").toArray().map((element) => element.attribs.href).sort(), isbnRoutes);
assert.equal($about(".book-gallery + p").text().trim().split(/\s+/).length, 100);
const partnership = $about('.book-gallery + p a[href="https://nabpr.org"]');
assert.equal(partnership.text(), "National Association of Baptist Professors of Religion");
assert.equal(partnership.find(".external-icon").length, 0);
assert.equal($about(".page__date").length, 0);

for (const path of isbnRoutes) {
  const book = documents.get(fileAt(path));
  const isbn = path.split("/")[2];
  assert.ok(book(`meta[name="citation_isbn"][content="${isbn}"]`).length);
  const cover = book(".book-cover-link > img.book-cover");
  assert.equal(cover.length, 1, `Missing linked cover on ${path}`);
  assert.equal(cover.parent().attr("href"), `/assets/covers/${isbn}.jpg`);
  assert.ok(cover.attr("srcset")?.includes("840w"), `Missing high-resolution WebP variant on ${path}`);
  assert.equal(book('.book-sellers a[href^="https://www.mupress.org/"] .external-icon').length, 1);
  assert.equal(book(".page__share + hr + .book-pagination").length, 1, `Missing navigation divider on ${path}`);
  for (const network of ["twitter", "facebook", "linkedin"]) {
    assert.equal(book(`.page__share .btn--${network} use`).attr("href"), `/assets/icons/font-awesome.svg#${network}`);
  }
  assert.equal(book(".page__share .external-icon").length, 0);
  for (const item of book(".book-pagination a").toArray()) {
    assert.ok(["prev", "next"].includes(item.attribs.rel));
    const label = book(item).text().trim();
    assert.ok(/←|→/.test(label) && !label.includes(":"), `Expected the short book title and arrow on ${path}`);
  }
  const graph = JSON.parse(read(fileAt(path + "metadata.json")))["@graph"];
  assert.ok(graph.some((entry) => entry["@type"] === "Book" && entry.isbn === isbn));
}
for (const path of ["feed.xml", "feed/feed.json", "feed/twtxt.txt", "robots.txt", "humans.txt", "credits.txt", "techstack.md", "techstack.yml", "sw.js", "pagefind/pagefind.js"]) {
  assert.ok(files.has(path), `Missing ${path}`);
}
const announcement = domain + "/books/9798897360567/";
assert.ok(JSON.parse(read("feed/feed.json")).items.some(({ url }) => url === announcement));
assert.ok(read("feed.xml").includes(announcement) && read("feed/twtxt.txt").includes(announcement));
for (const icon of JSON.parse(read("assets/images/site.webmanifest")).icons) checkLink(icon.src, "manifest", domain);
for (const page of ["contact", "submissions", "editors/joao-chaves"]) {
  const file = page + "/index.html";
  assert.ok(!read(file).includes("Joao_Chaves@baylor.edu"), `Clear email in ${file}`);
  assert.equal(documents.get(file)('a[href="mailto:Joao_Chaves@baylor.edu"]').length, 1);
}
assert.match(documents.get("editors/kate-hanch/index.html")("em").first().text(), /19th-Century America$/);
console.log(`Verified ${pages.length} pages, ${redirects.size} redirects, six book records, and the feed, image, and metadata links.`);
