# Datos públicos reales

Este directorio está reservado para el dataset público real del observatorio. En el MVP permanece vacío: todo el desarrollo y las demostraciones usan `fixtures/demo/`, un dataset sintético que nunca se mezcla con datos reales.

## Estructura prevista

```text
data/
  dataset.json
  persons/<id>.json
  organizations/<id>.json
  cases/<id>.json
  relationships/<id>.json
  sources/<id>.json
  signals/<id>.json
```

- Los contratos de cada registro viven en `packages/schema/` y `docs/contracts/`.
- En modo producción (`"synthetic": false`), el build rechaza registros sin aprobación humana, sin fuentes o sin confirmación de que las personas son adultas.
- Los señalamientos no verificados se almacenan en `signals/` y nunca modifican el scoring ni crean aristas del grafo.

La carga de registros reales queda fuera del MVP y requiere definir antes jurisdicción, política editorial y flujo de respuesta/rectificación.
