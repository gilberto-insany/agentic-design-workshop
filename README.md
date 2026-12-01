# Agentic Design · Design Boost

Landing page do workshop de 20 de janeiro de 2027. O site é estático e não exige instalação.

Abra uma prévia local com `python3 -m http.server 8768 --directory dist` e acesse `http://localhost:8768`.

- `dist/index.html` contém a página.
- `dist/styles.css` e `dist/workshop.js` contêm os estilos e as interações.
- `node illustration/build-plotter.mjs` atualiza a bancada isométrica e sua imagem estática. A projeção usa o kit Anatomy e os sólidos usam Hairline. Os dois são licenciados sob MIT ([Anatomy](illustration/vendor/LICENSE) e [Hairline](illustration/vendor/hairline/LICENSE)).
