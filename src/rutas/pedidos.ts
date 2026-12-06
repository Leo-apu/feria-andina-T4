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

  const itemsValidados: ItemPedido[] = [];
  const cantidadPorProducto = new Map<number, number>();

  for (const entrada of cuerpo.items) {
    if (typeof entrada !== 'object' || entrada === null) {
      res.status(400).json({ error: 'item inválido' });
      return;
    }
    const item = entrada as Record<string, unknown>;
    const productoId = enteroPositivo(item.productoId);
    const cantidad = enteroPositivo(item.cantidad);
    if (productoId === null || cantidad === null) {
      res.status(400).json({ error: 'productoId y cantidad deben ser enteros positivos' });
      return;
    }

    const producto = buscarProducto(productoId);
    if (!producto) {
      res.status(404).json({ error: 'Producto no encontrado' });
      return;
    }

    const acumulado = (cantidadPorProducto.get(productoId) ?? 0) + cantidad;
    if (acumulado > producto.stock) {
      res.status(409).json({ error: 'Sin stock suficiente' });
      return;
    }

    cantidadPorProducto.set(productoId, acumulado);
    itemsValidados.push({ productoId, cantidad, precioUnitario: producto.precio });
  }

  for (const [productoId, cantidad] of cantidadPorProducto.entries()) {
    descontarStock(productoId, cantidad);
  }

  let subtotal = 0;
  let totalUnidades = 0;
  for (const item of itemsValidados) {
    subtotal += item.precioUnitario * item.cantidad;
    totalUnidades += item.cantidad;
  }

  const tasaDescuento = calcularDescuento(totalUnidades);
  const descuento = Math.round(subtotal * tasaDescuento);
  const subtotalConDescuento = subtotal - descuento;
  const costoEnvio = calcularCostoEnvio(subtotalConDescuento);
  const total = subtotalConDescuento + costoEnvio;

  const pedido = guardarPedido({
    cooperativaId,
    items: itemsValidados,
    subtotal,
    descuento,
    costoEnvio,
    total,
  });

  res.status(201).json(pedido);
});

// PATCH /pedidos/:id/estado
rutasPedidos.patch('/pedidos/:id/estado', soloAdmin, (req, res) => {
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
  if (!pedido) {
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
