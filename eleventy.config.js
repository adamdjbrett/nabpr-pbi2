import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { dirname, join, resolve } from "node:path";
import Image, { eleventyImageTransformPlugin } from "@11ty/eleventy-img";
import { load } from "cheerio";
import compression from "compression";
import MarkdownIt from "markdown-it";
import anchor from "markdown-it-anchor";
import { load as parseYAML } from "js-yaml";
import { siteSchema } from "./scripts/schema.mjs";
import { emailLink } from "./scripts/email.mjs";
import { addOptimization } from "./scripts/optimize.mjs";
import packageInfo from "./package.json" with { type: "json" };

const run = promisify(execFile);
const markdown = new MarkdownIt({ html: true, linkify: true, typographer: true });
// Preserve heading IDs from the original Kramdown pages.
const legacySlug = (heading) => heading.toLowerCase().replace(/^[^a-z]+|[^a-z0-9 _-]/g, "").replaceAll(" ", "-");
markdown.use(anchor, {
  slugify: legacySlug,
  tabIndex: false,
});

export default function (config) {
  config.setServerOptions({
    liveReload: process.env.PBI_LIVE_RELOAD === "1",
    serverThread: false,
    middleware: [compression()],
  });
  config.setLibrary("md", markdown);
  config.addShortcode("email", emailLink);
  config.addShortcode("icon", (name, classes = "") =>
    `<svg class="icon svg-inline--fa ${classes}" aria-hidden="true" focusable="false"><use href="/assets/icons/font-awesome.svg#${name}"></use></svg>`);
  config.addAsyncShortcode("homepageCover", async function (isbn) {
    const urlPath = "/assets/responsive/";
    const metadata = await Image(`src/assets/images/${isbn}.webp`, {
      outputDir: join(dirname(this.page.outputPath), urlPath),
      urlPath,
      widths: [120, 180, 240, 270, 300, 330, 360],
      formats: ["webp"],
      sharpWebpOptions: { quality: 29, effort: 6 },
    });
    return Image.generateHTML(metadata, {
      alt: "", loading: "lazy", decoding: "async", "eleventy:ignore": "",
      sizes: "auto, (max-width: 30em) 25vw, 7.5rem",
    });
  });
  config.addDataExtension("yml", parseYAML);
  config.addGlobalData("buildId", process.env.DEPLOY_ID || Date.now().toString(36));
  config.addGlobalData("webmentionEndpoint", process.env.PBI_WEBMENTION_ENDPOINT || null);
  config.addGlobalData("indieauthMetadata", process.env.PBI_INDIEAUTH_METADATA || null);
  config.addGlobalData("analyticsId", process.env.PBI_ANALYTICS || null);
  config.addGlobalData("generator", `Build Awesome ${packageInfo.devDependencies["@awesome.me/buildawesome"]}`);
  config.addFilter("markdown", (value) => markdown.render(value ?? ""));
  config.addFilter("inlineMarkdown", (value) => markdown.renderInline(value ?? ""));
  config.addFilter("tocHeadings", (content) => {
    const $ = load(content);
    return $("h2[id], h3[id]").map((_, heading) => ({
      id: heading.attribs.id,
      text: $(heading).text(),
      nested: heading.tagName === "h3",
    })).get();
  });
  config.addFilter("schema", siteSchema);
  config.addFilter("htmlPages", (items) => items.filter(({ url }) => url?.endsWith("/")));
  config.addFilter("legacySlug", legacySlug);
  config.addFilter("json", (value) => JSON.stringify(value));

  config.addCollection("books", (api) => api.getFilteredByTag("book").sort((a, b) =>
    (a.data.order ?? 2) - (b.data.order ?? 2) || a.fileSlug.localeCompare(b.fileSlug)));
  config.addPassthroughCopy({ "src/assets": "assets", "src/static/techstack.yml": "techstack.yml", "src/static/favicon.ico": "favicon.ico" });
  config.addPlugin(eleventyImageTransformPlugin, {
    formats: ["webp"],
    widths: [160, 320, 480, 640, 960, "auto"],
    urlPath: "/assets/responsive/",
    transformOnRequest: false,
    failOnError: true,
    sharpWebpOptions: { quality: 72 },
    htmlOptions: { imgAttributes: { loading: "lazy", decoding: "async" } },
  });
  addOptimization(config);
  let outputDirectory;
  config.on("eleventy.after", async ({ dir, results }) => {
    const homepage = results.find((result) => result.url === "/");
    if (homepage) outputDirectory = dirname(homepage.outputPath);
    const { stdout } = await run("pagefind", ["--site", resolve(outputDirectory ?? dir.output), "--exclude-selectors", ".page__share"]);
    console.log(stdout.trim());
  });

  return { dir: { input: "src", output: "_site" }, htmlTemplateEngine: "liquid" };
}
