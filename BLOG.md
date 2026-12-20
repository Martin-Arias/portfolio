# Editor de armartin.dev

Entrá en /admin/ con la clave privada de administración. La clave se conserva en memoria hasta cerrar o recargar la pestaña. Guardá los cambios antes de salir.

El título sugiere una URL que podés ajustar antes del primer guardado. El cuerpo admite Markdown. Guardar borrador conserva intacta la versión pública. Publicar actualiza el artículo y el listado. Retirar lo oculta sin borrar el borrador. Las imágenes se insertan mediante URL.

Los artículos viven en D1, no en Git. El esquema está en schema.sql. Para probar con una base independiente ejecutá `npx wrangler d1 execute portfolio-blog --local --file=schema.sql` y `npm run dev`. La fila owner con id 1 contiene el SHA-256 hexadecimal de una clave aleatoria de 32 bytes expresada como 64 caracteres hexadecimales. Usá claves distintas en cada entorno. Nunca copies la clave en el repositorio.
