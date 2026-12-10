import { readFile } from "node:fs/promises";
import { load } from "cheerio";
import CleanCSS from "clean-css";
import { minify as minifyHTML } from "html-minifier-terser";
import { PurgeCSS } from "purgecss";
import { minify as minifyJS } from "terser";
import { encodeEmailLinks } from "./email.mjs";

const externalCSS = new CleanCSS({ level: { 1: { specialComments: "all" } } });
const inlineCSS = new CleanCSS({ level: { 1: { specialComments: 0 } } });

function minifyCSS(source, minifier = inlineCSS) {
  const result = minifier.minify(source);
  if (result.errors.length) throw new Error(result.errors.join("\n"));
  return result.styles;
}

export function addOptimization(config) {
  let styles;
  const includes = "src/_includes/";
  config.on("eleventy.before", async () => {
    styles = await Promise.all([
      readFile(includes + "minimal-mistakes.css", "utf8"),
      readFile(includes + "site.css", "utf8"),
      readFile(includes + "minimal-mistakes-dark.css", "utf8"),
    ]);
  });

  config.addTransform("minify-output", async function (content) {
    const path = this.page.outputPath;
    if (path?.endsWith(".css")) return minifyCSS(content, externalCSS);
    if (path?.endsWith(".js")) return (await minifyJS(content)).code;
    if (!path?.endsWith(".html")) return content;

    const $ = load(content);
    $("a[href^='http']").each((_, anchor) => {
      const { hostname } = new URL(anchor.attribs.href);
      if (hostname === "nabpr.org" || hostname.endsWith(".nabpr.org") || $(anchor).closest(".page__share, .page__footer").length) return;
      $(anchor).append('<svg class="icon external-icon" aria-hidden="true" focusable="false"><use href="/assets/icons/font-awesome.svg#external-link-alt"></use></svg>');
    });
    content = $.html();
    const [theme, site, dark] = styles;
    const critical = await new PurgeCSS().purge({
      content: [{ raw: content, extension: "html" }],
      css: [{ raw: theme + "\n" + site }, { raw: dark }],
      fontFace: true,
      keyframes: true,
      safelist: { standard: ["no-js", "hidden", "data-theme", "dark", "open"] },
    });
    content = content
      .replace("__PBI_CRITICAL__", () => critical[0].css)
      .replace("__PBI_DARK_CRITICAL__", () => critical[1].css);
    return encodeEmailLinks(await minifyHTML(content, {
      collapseWhitespace: true,
      conservativeCollapse: true,
      removeComments: true,
      ignoreCustomComments: this.page.url === "/" ? [] : [/^\.example$/],
      minifyCSS: (source) => minifyCSS(source),
      minifyJS: true,
    }));
  });
}
