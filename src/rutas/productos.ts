import { Router } from 'express';
import { borrarProducto, existeCooperativa, productosDeCooperativa } from '../datos/productos.js';
import { soloAdmin } from '../middlewares/soloAdmin.js';
import { enteroPositivo } from '../validaciones.js';

export const rutasProductos = Router();

// GET /productos?coop=3&pagina=1
rutasProductos.get('/productos', (req, res) => {
  const cooperativaId = enteroPositivo(req.query.coop);
  if (cooperativaId === null) {
    res.status(400).json({ error: 'cooperativaId inválido' });
    return;
  }
  const pagina = req.query.pagina === undefined ? 1 : enteroPositivo(req.query.pagina);
  if (pagina === null) {
    res.status(400).json({ error: 'pagina inválida' });
    return;
  }
  if (!existeCooperativa(cooperativaId)) {
    res.status(404).json({ error: 'Cooperativa no encontrada' });
    return;
  }
  res.json(productosDeCooperativa(cooperativaId, pagina));
});

// DELETE /productos/:id (solo administración)
rutasProductos.delete('/productos/:id', soloAdmin, (req, res) => {
  const id = enteroPositivo(req.params.id);
  if (id === null) {
    res.status(400).json({ error: 'id inválido' });
    return;
  }
  if (!borrarProducto(id)) {
    res.status(404).json({ error: 'Producto no encontrado' });
    return;
  }
  res.status(204).end();
});
