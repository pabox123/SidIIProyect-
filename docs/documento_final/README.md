# Fuentes del documento final

`docs/CineConecta_Documento_Final.pdf` se arma con estos archivos:

- `cover.html`: portada, integrantes, resumen y contenido.
- Parte A: páginas 2 a 11 de `docs/CineConecta_Entrega_General.pdf`.
- Parte B: `docs/CineConecta_Requerimientos_y_Arquitectura.pdf`.
- `partec.html` + `style.css`: Parte C (secciones VII a XII).
- `er.dot` y `mongo.dot`: diagramas (Graphviz) de la base relacional y de MongoDB.

Para regenerarlo (Graphviz, Google Chrome y Python con `pypdf` y `reportlab`), desde esta carpeta:

```bash
dot -Tsvg er.dot -o er.svg && dot -Tsvg mongo.dot -o mongo.svg
google-chrome --headless --no-pdf-header-footer --print-to-pdf=cover.pdf cover.html
google-chrome --headless --no-pdf-header-footer --print-to-pdf=partec.pdf partec.html
python3 build.py && mv CineConecta_Documento_Final.pdf ..
```
