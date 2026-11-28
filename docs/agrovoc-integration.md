# AGROVOC · FAO

Consulta realizada el 28 de noviembre de 2026 por la REST API oficial de Skosmos. Se utilizó `/search` por término e idioma y `/agrovoc/data` para recuperar el concepto en JSON-LD. Se guardaron las URIs y las relaciones `broader`, `narrower` y `related`, las etiquetas preferidas y los sinónimos en idiomas de la FAO. El conjunto de datos se atribuye a **FAO, AGROVOC**, bajo las condiciones CC BY IGO 3.0 publicadas para los idiomas utilizados. La selección y los mapeos institucionales pertenecen a TalentHub. [Acceso de máquina](https://www.fao.org/agrovoc/es/machine-use) · [Licencia FAO](https://aims.fao.org/standards/agrovoc/access-agrovoc)

| Consulta | URI o resultado |
| --- | --- |
| Hongos y Fungi | c_3145 |
| Fitopatología | c_5974 |
| Papa | c_13551 |
| Agricultura sostenible | c_33561 |
| Control biológico | c_918 |
| Gestión ambiental | c_37875 |
| Microbiología | c_4800 |
| Ciencias del suelo | Sin coincidencia en la consulta |
| Edafología | c_7188, mapeo cercano a la macroárea institucional Ciencias del suelo |

Las URIs completas están en `integral/agrovoc-snapshot.json`. El HTML de exploración y la consola de REST/SPARQL no fueron accesibles desde la herramienta de navegación web. Las peticiones JSON a REST sí devolvieron resultados desde la terminal con red autorizada. La aplicación usa REST y conserva la caché ante errores, con tiempo máximo de 7,5 segundos por petición y reutilización del resultado por 60 segundos. La pantalla permite actualizar únicamente los términos seleccionados. El esquema PostgreSQL contempla la persistencia de mapeos y del contenido del conector. El modo local guarda los resultados actualizados en el JSON privado.