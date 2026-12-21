# wishlist

Mi lista de deseos personal, hecha con Astro y publicada en https://acoidaan.github.io/wishlist/

## Añadir un deseo

**Desde el móvil o GitHub:** abre un issue con la plantilla **Nuevo deseo** y pega el enlace, el precio y las etiquetas. Una Action saca el nombre y la foto de la página de la tienda, lo añade arriba de la lista, despliega la web y cierra el issue. Si algo falla, comenta en el issue qué ha pasado: edítalo y se vuelve a intentar. Solo funciona con issues abiertos por ti.

**Desde el PC:**

```sh
cd wishlist
npm run add -- https://amzn.eu/d/xxxx
```

Te pregunta lo que no encuentre (precio, etiquetas). También acepta `--price 49.90 --tags "vinilo, musica" --title "..." --image <url>`.

**A mano:** edita `wishlist/src/data/items.json`. Si te equivocas (una coma, un precio con texto), `npm run build` te dice qué deseo y qué campo está mal.

## Quitar un deseo

Borra su bloque de `wishlist/src/data/items.json`, desde GitHub o en local.

## Desarrollo

```sh
cd wishlist
npm install
npm run dev     # http://localhost:4321/wishlist/
npm test        # tests del script de añadir
```
