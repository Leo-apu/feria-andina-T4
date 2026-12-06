import { Router } from 'express';
import { actualizarEstadoPedido, buscarPedido, guardarPedido, type ItemPedido } from '../datos/pedidos.js';
import { buscarProducto, descontarStock, existeCooperativa } from '../datos/productos.js';
import { calcularDescuento } from '../descuentos.js';
import { esEstadoPedidoValido, puedeCambiarEstado } from '../estadosPedido.js';
import { soloAdmin } from '../middlewares/soloAdmin.js';
import { enteroPositivo } from '../validaciones.js';

export const rutasPedidos = Router();

const ENVIO_GRATIS_DESDE = 50000;
const COSTO_ENVIO_ESTANDAR = 3500;

function calcularCostoEnvio(subtotalConDescuento: number): number {
  return subtotalConDescuento >= ENVIO_GRATIS_DESDE ? 0 : COSTO_ENVIO_ESTANDAR;
}

type ResultadoItems =
  | { ok: true; items: ItemPedido[]; cantidadPorProducto: Map<number, number> }
  | { ok: false; status: 400 | 404 | 409; error: string };

function prepararItemsPedido(entradas: unknown[]): ResultadoItems {
  const items: ItemPedido[] = [];
  const cantidadPorProducto = new Map<number, number>();

  for (const entrada of entradas) {
    if (typeof entrada !== 'object' || entrada === null) {
      return { ok: false, status: 400, error: 'item inválido' };
    }
    const item = entrada as Record<string, unknown>;
    const productoId = enteroPositivo(item.productoId);
    const cantidad = enteroPositivo(item.cantidad);
    if (productoId === null || cantidad === null) {
      return { ok: false, status: 400, error: 'productoId y cantidad deben ser enteros positivos' };
    }

    const producto = buscarProducto(productoId);
    if (!producto) {
      return { ok: false, status: 404, error: 'Producto no encontrado' };
    }

    const acumulado = (cantidadPorProducto.get(productoId) ?? 0) + cantidad;
    if (acumulado > producto.stock) {
      return { ok: false, status: 409, error: 'Sin stock suficiente' };
    }

    cantidadPorProducto.set(productoId, acumulado);
    items.push({ productoId, cantidad, precioUnitario: producto.precio });
  }

  return { ok: true, items, cantidadPorProducto };
}

function calcularTotalesPedido(items: ItemPedido[]): {
  subtotal: number;
  descuento: number;
  costoEnvio: number;
  total: number;
} {
  let subtotal = 0;
  let totalUnidades = 0;
  for (const item of items) {
    subtotal += item.precioUnitario * item.cantidad;
    totalUnidades += item.cantidad;
  }

  const descuento = Math.round(subtotal * calcularDescuento(totalUnidades));
  const subtotalConDescuento = subtotal - descuento;
  const costoEnvio = calcularCostoEnvio(subtotalConDescuento);

  return {
    subtotal,
    descuento,
    costoEnvio,
    total: subtotalConDescuento + costoEnvio,
  };
}

// POST /pedidos
rutasPedidos.post('/pedidos', soloAdmin, (req, res) => {
  const cuerpo = req.body as Record<string, unknown> | undefined;
  const cooperativaId = enteroPositivo(cuerpo?.cooperativaId);
  if (cooperativaId === null) {
    res.status(400).json({ error: 'cooperativaId inválido' });
    return;
  }

  if (!Array.isArray(cuerpo?.items) || cuerpo.items.length === 0) {
    res.status(400).json({ error: 'items debe ser una lista no vacía' });
    return;
  }

  if (!existeCooperativa(cooperativaId)) {
    res.status(404).json({ error: 'Cooperativa no encontrada' });
    return;
  }

  const resultado = prepararItemsPedido(cuerpo.items);
  if (!resultado.ok) {
    res.status(resultado.status).json({ error: resultado.error });
    return;
  }

  for (const [productoId, cantidad] of resultado.cantidadPorProducto.entries()) {
    descontarStock(productoId, cantidad);
  }

  const totales = calcularTotalesPedido(resultado.items);
  const pedido = guardarPedido({
    cooperativaId,
    items: resultado.items,
    ...totales,
  });

  res.status(201).json(pedido);
});

// PATCH /pedidos/:id/estado
rutasPedidos.patch('/pedidos/:id/estado', soloAdmin, (req, res) => {
  const cooperativaSolicitante = enteroPositivo(req.header('x-cooperativa-id'));
  if (cooperativaSolicitante === null) {
    res.status(400).json({ error: 'x-cooperativa-id inválido' });
    return;
  }

  const id = enteroPositivo(req.params.id);
  if (id === null) {
    res.status(400).json({ error: 'id inválido' });
    return;
  }

  const cuerpo = req.body as Record<string, unknown> | undefined;
  const nuevoEstado = cuerpo?.estado;
  if (!esEstadoPedidoValido(nuevoEstado)) {
    res.status(400).json({ error: 'estado inválido' });
    return;
  }

  const pedido = buscarPedido(id);
  if (!pedido || pedido.cooperativaId !== cooperativaSolicitante) {
    res.status(404).json({ error: 'Pedido no encontrado' });
    return;
  }

  if (!puedeCambiarEstado(pedido.estado, nuevoEstado)) {
    res.status(409).json({ error: 'Transición de estado no permitida' });
    return;
  }

  const actualizado = actualizarEstadoPedido(id, nuevoEstado);
  res.json(actualizado);
});
