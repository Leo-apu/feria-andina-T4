import type { EstadoPedido } from '../estadosPedido.js';

export interface ItemPedido {
  productoId: number;
  cantidad: number;
  precioUnitario: number;
}

export interface Pedido {
  id: number;
  cooperativaId: number;
  items: ItemPedido[];
  subtotal: number;
  descuento: number;
  costoEnvio: number;
  total: number;
  estado: EstadoPedido;
}

export interface NuevoPedido {
  cooperativaId: number;
  items: ItemPedido[];
  subtotal: number;
  descuento: number;
  costoEnvio: number;
  total: number;
}

let pedidos: Pedido[] = [];
let siguienteId = 1;

export function guardarPedido(datos: NuevoPedido): Pedido {
  const pedido: Pedido = {
    id: siguienteId++,
    ...datos,
    estado: 'pendiente',
  };
  pedidos.push(pedido);
  return { ...pedido, items: pedido.items.map((item) => ({ ...item })) };
}

export function buscarPedido(id: number): Pedido | undefined {
  const encontrado = pedidos.find((p) => p.id === id);
  return encontrado ? { ...encontrado, items: encontrado.items.map((item) => ({ ...item })) } : undefined;
}

export function actualizarEstadoPedido(id: number, estado: EstadoPedido): Pedido | undefined {
  const encontrado = pedidos.find((p) => p.id === id);
  if (!encontrado) {
    return undefined;
  }
  encontrado.estado = estado;
  return { ...encontrado, items: encontrado.items.map((item) => ({ ...item })) };
}

export function reiniciarPedidos(): void {
  pedidos = [];
  siguienteId = 1;
}
