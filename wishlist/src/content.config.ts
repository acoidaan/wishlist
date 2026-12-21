import { defineCollection, z } from "astro:content";
import { file } from "astro/loaders";

// Valida src/data/items.json al compilar: si falta algo, el build dice qué deseo y qué campo
const items = defineCollection({
  loader: file("src/data/items.json", {
    // El JSON es una lista sin ids: el id es la posición, para conservar el orden
    parser: (text) =>
      JSON.parse(text).map((item: object, i: number) => ({ id: String(i).padStart(4, "0"), ...item })),
  }),
  schema: z.object({
    title: z.string().min(1),
    price: z.number().positive(),
    url: z.string().url(),
    image: z.string().min(1),
    tags: z.array(z.string()).default([]),
  }),
});

export const collections = { items };
