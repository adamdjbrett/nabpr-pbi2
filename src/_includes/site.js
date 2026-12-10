const navigation = document.querySelector("#site-nav");
const visibleLinks = navigation.querySelector(".visible-links");
const linkItems = Array.from(visibleLinks.children);
const menu = document.querySelector("#menu-links");
const menuToggle = document.querySelector("#menu-toggle");
const search = document.querySelector("#site-search");
const searchToggle = document.querySelector("#search-toggle");
const searchContainer = document.querySelector("#pagefind-search");

function fitLinks() {
  linkItems.forEach((item) => { item.hidden = false; });
  const availableWidth = visibleLinks.clientWidth;
  let usedWidth = 0;
  for (const item of linkItems) {
    usedWidth += item.getBoundingClientRect().width;
    item.hidden = usedWidth > availableWidth;
  }
}
fitLinks();
new ResizeObserver(fitLinks).observe(navigation);

function setMenu(open) {
  menu.hidden = !open;
  menuToggle.setAttribute("aria-expanded", String(open));
}

menuToggle.addEventListener("click", () => setMenu(menu.hidden));
document.addEventListener("click", (event) => {
  if (!menu.hidden && !menu.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !menu.hidden) {
    setMenu(false);
    menuToggle.focus();
  }
});

let searchAssets;

function focusSearch() {
  searchContainer.querySelector("input")?.focus();
}

async function openSearch() {
  if (search.open) {
    focusSearch();
    return;
  }
  setMenu(false);
  search.showModal();
  try {
    searchAssets ??= Promise.all([
      loadSearchAsset("link", { rel: "stylesheet", href: "/pagefind/pagefind-ui.css" }),
      loadSearchAsset("script", { src: "/pagefind/pagefind-ui.js" }),
    ]).then(() => new window.PagefindUI({ element: "#pagefind-search", showImages: false, resetStyles: false }));
    await searchAssets;
    if (search.open) focusSearch();
  } catch {
    searchAssets = undefined;
    searchContainer.textContent = "Search could not load. Close search and try again when online.";
  }
}

function loadSearchAsset(tag, attributes) {
  return new Promise((resolve, reject) => {
    const asset = Object.assign(document.createElement(tag), attributes);
    asset.onload = resolve;
    asset.onerror = () => { asset.remove(); reject(new Error("Pagefind asset unavailable")); };
    document.head.append(asset);
  });
}

searchToggle.addEventListener("click", openSearch);
document.addEventListener("keydown", (event) => {
  if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return;
  event.preventDefault();
  openSearch();
});

search.addEventListener("click", (event) => {
  if (event.target !== search) return;
  const bounds = search.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) search.close();
});
search.addEventListener("close", () => searchToggle.focus());

const publicationCover = document.querySelector("#homepage-publication-cover");
if (publicationCover) {
  const nearViewport = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    publicationCover.replaceWith(publicationCover.content);
    nearViewport.disconnect();
  }, { rootMargin: "100px" });
  nearViewport.observe(publicationCover.parentElement);
}

const homepageManifest = document.querySelector("#homepage-manifest");
if (homepageManifest) {
  window.addEventListener("load", () => {
    requestAnimationFrame(() => homepageManifest.replaceWith(homepageManifest.content));
  }, { once: true });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(console.error));
}
