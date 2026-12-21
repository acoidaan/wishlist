#!/usr/bin/env node
// Añade un deseo a src/data/items.json.
//   npm run add -- <enlace> [--price 49.9] [--tags "vinilo, musica"] [--title "..."] [--image <url>]
// Lo que falte (título, foto) se saca de la página del producto; el precio se pregunta si no se encuentra.
// La Action del formulario de GitHub lo llama con --issue (lee el cuerpo del issue de ISSUE_BODY).
import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const ITEMS = fileURLToPath(new URL("../src/data/items.json", import.meta.url));
const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

// Formulario de issue: "### Etiqueta\n\nvalor" por campo, "_No response_" si está vacío
export function parseIssue(body) {
  const fields = {};
  for (const [, label, value] of String(body).matchAll(/^###\s+(.+)\n+([\s\S]*?)(?=\n###\s|$)/gm)) {
    const v = value.trim();
    if (v && v !== "_No response_") fields[label.trim().toLowerCase()] = v;
  }
  return {
    url: fields["enlace"],
    price: fields["precio"],
    tags: fields["etiquetas"],
    title: fields["nombre"],
    image: fields["foto"],
  };
}

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

function meta(html, prop) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name|itemprop)=["']${prop}["'][^>]*>`,
    "i"
  );
  const tag = html.match(re)?.[0];
  return tag && decode(tag.match(/content=["']([^"']*)["']/i)?.[1] ?? "");
}

// Saca título, foto y precio del HTML de una tienda (Open Graph, Amazon o JSON-LD)
export function scrape(html) {
  const amazonTitle = html.match(/id="productTitle"[^>]*>([^<]+)</)?.[1];
  let title =
    (amazonTitle && decode(amazonTitle)) ||
    meta(html, "og:title") ||
    decode(html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? "");
  // "Amazon.es: Sony WH-1000XM5 - Auriculares inalámbricos, ..." -> "Sony WH-1000XM5"
  title = title.replace(/^amazon\.[a-z.]+:\s*/i, "").split(/\s[|–-]\s|,\s/)[0].trim();

  const image =
    html.match(/data-old-hires="(https:[^"]+)"/)?.[1] ||
    meta(html, "og:image:secure_url") ||
    meta(html, "og:image") ||
    meta(html, "twitter:image");

  const priceRaw =
    meta(html, "product:price:amount") ||
    meta(html, "og:price:amount") ||
    html.match(/"priceAmount"\s*:\s*(\d+(?:\.\d+)?)/)?.[1] ||
    html.match(/class="a-offscreen">\s*([\d.,]+)/)?.[1] ||
    html.match(/"price"\s*:\s*"?(\d+(?:[.,]\d+)?)/)?.[1];

  return {
    title: title || undefined,
    image: image ? image.replace(/^\/\//, "https://") : undefined,
    price: priceRaw,
  };
}

export function toPrice(v) {
  if (v == null || v === "") return undefined;
  let s = String(v).replace(/[€\s]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); // 1.239,00 -> 1239.00
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : undefined;
}

export const toTags = (v) =>
  [...new Set(String(v ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))];

async function fetchPage(url) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": "es-ES,es;q=0.9" },
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });
    // Un producto que ya no existe suele redirigir a la portada: eso no es el producto
    const depth = (u) => new URL(u).pathname.split("/").filter(Boolean).length;
    if (!res.ok || (res.redirected && depth(res.url) < Math.min(2, depth(url)))) return "";
    return await res.text();
  } catch {
    return "";
  }
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--issue") out.issue = true;
    else if (a.startsWith("--")) out[a.slice(2)] = argv[++i];
    else out.url ??= a;
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const input = args.issue ? parseIssue(process.env.ISSUE_BODY) : args;
  const fail = (msg) => {
    console.error(msg);
    process.exit(1);
  };

  let url;
  try {
    url = new URL(input.url).href;
  } catch {
    fail(`El enlace no es válido: ${input.url ?? "(vacío)"}`);
  }

  const items = JSON.parse(await readFile(ITEMS, "utf8"));
  if (items.some((it) => it.url === url)) fail(`Ese enlace ya está en la lista: ${url}`);

  const needsPage = !input.title || !input.image || toPrice(input.price) == null;
  const found = needsPage ? scrape(await fetchPage(url)) : {};

  const item = {
    title: input.title?.trim() || found.title,
    price: toPrice(input.price) ?? toPrice(found.price),
    url,
    image: input.image?.trim() || found.image,
    tags: toTags(input.tags),
  };

  // En el PC se pregunta lo que falte; en la Action se falla con un mensaje claro
  if (process.stdin.isTTY && !args.issue) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ask = async (q, def) => (await rl.question(def ? `${q} [${def}]: ` : `${q}: `)).trim() || def;
    item.title = await ask("Nombre", item.title);
    item.price = toPrice(await ask("Precio en €", item.price && String(item.price)));
    item.image = await ask("Foto (URL)", item.image);
    if (!item.tags.length) item.tags = toTags(await ask("Etiquetas separadas por comas", ""));
    rl.close();
  }

  const missing = ["title", "price", "image"].filter((k) => !item[k]);
  if (missing.length) {
    const names = { title: "Nombre", price: "Precio", image: "Foto" };
    fail(
      `No he podido sacar ${missing.map((k) => names[k]).join(", ")} de la página. ` +
        `Rellénalo a mano y vuelve a intentarlo.`
    );
  }

  items.unshift(item); // lo último que añades sale primero
  await writeFile(ITEMS, JSON.stringify(items, null, 2) + "\n");
  console.log(`Añadido: ${item.title} (${item.price} €)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
