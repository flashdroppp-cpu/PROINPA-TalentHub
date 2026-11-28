# Versión web (GitHub Pages)

Empaqueta `server.mjs` y `public/app.mjs` en un solo `index.html` que funciona sin servidor: las llamadas a `/api/*` se atienden dentro del navegador. Los datos son ficticios y se reinician al recargar la página.

```sh
cd web && npm install && npm run build   # genera web/dist/index.html
```

Publicada en la rama `gh-pages`.
