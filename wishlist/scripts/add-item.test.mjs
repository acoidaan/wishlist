import test from "node:test";
import assert from "node:assert/strict";
import { parseIssue, scrape, toPrice, toTags } from "./add-item.mjs";

test("lee los campos del formulario de issue", () => {
  const body =
    "### Enlace\n\nhttps://a.co/d/x\n\n### Precio\n\n49,90 €\n\n### Etiquetas\n\nVinilo, musica\n\n### Nombre\n\n_No response_\n\n### Foto\n\n_No response_";
  assert.deepEqual(parseIssue(body), {
    url: "https://a.co/d/x",
    price: "49,90 €",
    tags: "Vinilo, musica",
    title: undefined,
    image: undefined,
  });
});

test("saca título y foto de Amazon", () => {
  const html =
    '<title>Amazon.es: Sony WH-1000XM5 - Auriculares inalámbricos, 30 h</title>' +
    '<img data-old-hires="https://m.media-amazon.com/images/I/511c.jpg">' +
    '<span class="a-offscreen">239,00 €</span>';
  assert.deepEqual(scrape(html), {
    title: "Sony WH-1000XM5",
    image: "https://m.media-amazon.com/images/I/511c.jpg",
    price: "239,00",
  });
});

test("saca título, foto y precio de Open Graph", () => {
  const html =
    '<meta property="og:title" content="Single Star Necklace &amp; Silver">' +
    '<meta property="og:image" content="//cdn.shop/a.jpg">' +
    '<meta property="product:price:amount" content="80,00">';
  assert.deepEqual(scrape(html), {
    title: "Single Star Necklace & Silver",
    image: "https://cdn.shop/a.jpg",
    price: "80,00",
  });
});

test("normaliza precio y etiquetas", () => {
  assert.equal(toPrice("49,90 €"), 49.9);
  assert.equal(toPrice("1.239,00"), 1239);
  assert.equal(toPrice("abc"), undefined);
  assert.equal(toPrice("0"), undefined);
  assert.deepEqual(toTags(" Vinilo, musica,, vinilo "), ["vinilo", "musica"]);
});
