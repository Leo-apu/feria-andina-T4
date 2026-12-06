import express, { type NextFunction, type Request, type Response } from 'express';
import { rutasPedidos } from './rutas/pedidos.js';
import { rutasProductos } from './rutas/productos.js';

export const app = express();
app.disable('x-powered-by');
app.use(express.json());
app.use(rutasProductos);
app.use(rutasPedidos);

// Errores no previstos: mensaje genérico al cliente y detalle al log.
app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(error);
  res.status(500).json({ error: 'Error interno' });
});
