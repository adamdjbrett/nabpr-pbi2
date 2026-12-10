const ref = (id) => ({ "@id": id });

export function siteSchema(path, title, description, site, metadata, books) {
  const { organization: parent, series, language } = metadata;
  const url = site.url + path;
  const publisher = ref(parent.id);
  const website = ref(site.url + "#website");
  const seriesRef = ref(site.url + "/#series");
  const page = ref(url + "#webpage");
  const merchant = { "@type": "Organization", name: site.publisher, url: site.publisherUrl };
  const bookNodes = books.map((book) => {
    const { data, fileSlug } = book;
    const people = data.contributors.map((name) => ({ "@type": "Person", name }));
    return {
      "@type": "Book", "@id": site.url + book.url + "#book",
      name: data.title, description: data.excerpt, url: site.url + book.url,
      isbn: fileSlug, identifier: fileSlug, inLanguage: language,
      image: site.url + "/assets/images/" + fileSlug + ".webp",
      datePublished: data.publishedOn, bookFormat: "https://schema.org/Paperback",
      [data.editorCredit ? "editor" : "author"]: people,
      publisher: merchant, isPartOf: seriesRef,
    };
  });
  const bookNode = bookNodes.find((book) => book.url === url);
  const graph = [
    {
      "@type": "Organization", "@id": parent.id, name: parent.name, alternateName: parent.alternateName,
      url: parent.url, logo: { "@type": "ImageObject", url: parent.logo },
      foundingDate: parent.foundingDate, sameAs: parent.profiles,
    },
    {
      "@type": "WebSite", ...website, url: site.url + "/", name: site.title, inLanguage: language,
      description: site.description, publisher, isPartOf: ref(parent.websiteId), about: seriesRef,
    },
    {
      "@type": "WebPage", ...page, url, name: title, description, inLanguage: language,
      isPartOf: website, publisher, mainEntity: bookNode ? ref(bookNode["@id"]) : seriesRef,
    },
    {
      "@type": "BookSeries", ...seriesRef, name: site.title, description: site.description,
      url: site.url + "/", inLanguage: language, publisher: merchant,
      sourceOrganization: publisher, about: series.topics, sameAs: [series.catalog],
      hasPart: bookNodes.map((book) => ref(book["@id"])),
    },
    ...(bookNode ? [bookNode] : bookNodes),
  ];
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c");
}
