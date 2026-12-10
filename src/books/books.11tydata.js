export default {
  eleventyComputed: {
    contributors: ({ books, page }) => books[page.fileSlug].contributors,
    publishedOn: ({ books, page }) => books[page.fileSlug].publishedOn,
  },
};
