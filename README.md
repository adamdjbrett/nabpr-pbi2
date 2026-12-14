[![Deploy to xmit](https://github.com/adamdjbrett/nabpr-pbi2/actions/workflows/xmit-deploy.yml/badge.svg?branch=main)](https://github.com/adamdjbrett/nabpr-pbi2/actions/workflows/xmit-deploy.yml)

[![Netlify Status](https://api.netlify.com/api/v1/badges/84c914b6-a51e-4602-a1d6-980e5b9f7373/deploy-status)](https://app.netlify.com/projects/nabpr-perspectives/deploys)
# Perspectives on Baptist Identities

The NABPR series website uses Build Awesome (Eleventy) 4.0.0-alpha.12, Liquid, plain CSS compiled from Minimal Mistakes 4.24.0, Pagefind, and a local Font Awesome SVG sprite.

## Develop and build

Use Node.js 22 or later.

```sh
npm ci
npm run dev
npm run build
npm run check
```

The preview starts at [localhost:8080](http://localhost:8080/). Build Awesome tries the next available port if 8080 is occupied. The preview compresses text responses and rebuilds when files change. Set `PBI_LIVE_RELOAD=1` to also refresh open browser tabs. Deploy the `_site` directory. Netlify uses `netlify.toml` and `_redirects`. Apache can use the generated `.htaccess`.

Content and templates live under `src`. Site identity, navigation, contacts, publication data, and design tokens live in `src/_data` as YAML. Book details remain at their ISBN URLs. The build minifies HTML, CSS, and JavaScript, creates responsive WebP variants, and generates Pagefind's index. Search loads on demand and opens with the search button, Cmd+K, or Ctrl+K.

The install manifest and service worker use the site root. The catalog and previously visited pages can be opened offline. Supply `PBI_ANALYTICS` with a GA measurement ID if analytics should run on the deployed site.

## IndieWeb and metadata

The homepage publishes an organization h-card and rel-me identity links. Books publish h-entries, and the catalog is an h-feed. Each book includes ISBN and contributor metadata for Zotero, and its Schema.org Book record belongs to the series. The site publishes Atom at `/feed.xml`, JSON Feed at `/feed/feed.json`, and twtxt at `/feed/twtxt.txt`.

For actual replies, set `inReplyTo.url`, `inReplyTo.title`, and `publishedOn` in the reply page's front matter. After publication, an editor can explicitly send a Webmention with `npm run webmention -- SOURCE_URL TARGET_URL`. The command verifies the published link and discovers the target’s receiver before posting.

Register the live domain with an IndieAuth provider and a receiver such as [Webmention.io](https://webmention.io/) to activate those services. Set `PBI_INDIEAUTH_METADATA` and `PBI_WEBMENTION_ENDPOINT` to the provisioned HTTPS endpoints. To display approved mentions, add `src/_data/webmentions.yml` keyed by the receiving page’s path, with each item’s `title` and `url`. Run [IndieWebify.me](https://indiewebify.me/) against the public site after deployment to verify reciprocal identity links and end-to-end mentions.

Published license information is available at `/credits.txt`.

Thanks to [xmit.co](https://xmit.co) for hosting.
