# Editor de armartin.dev

Abrí https://armartin.dev/admin/ con la cuenta de Google autorizada en Cloudflare Access. La sesión de la aplicación dura hasta ocho horas. El botón Salir cierra la sesión de Access. Guardá los cambios antes de salir.

El título sugiere una URL que podés ajustar antes del primer guardado. El cuerpo admite Markdown. Guardar borrador conserva intacta la versión pública. Publicar actualiza el artículo y el listado. Retirar lo oculta sin borrar el borrador. Las imágenes se insertan mediante URL.

Los artículos viven en D1. El esquema está en schema.sql. Para probar las páginas públicas localmente ejecutá `npx wrangler d1 execute portfolio-blog --local --file=schema.sql` y `npm run dev`. El panel requiere el dominio de producción y la identidad de Access. Probá las comprobaciones de identidad con `node access.test.mjs`.

La aplicación de Access protege armartin.dev/admin y sus subrutas. Si se recrea, actualizá la audiencia en access.mjs y sus pruebas. Mantené restringidos la política de correo, el proveedor Google y la duración de sesión. No reutilices la clave del editor anterior.
