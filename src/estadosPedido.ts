export type EstadoPedido = 'pendiente' | 'confirmado' | 'enviado' | 'entregado' | 'cancelado';

export const ESTADOS_PEDIDO: readonly EstadoPedido[] = [
  'pendiente',
  'confirmado',
  'enviado',
  'entregado',
  'cancelado',
];

const TRANSICIONES_VALIDAS: Record<EstadoPedido, readonly EstadoPedido[]> = {
  pendiente: ['confirmado', 'cancelado'],
  confirmado: ['enviado', 'cancelado'],
  enviado: ['entregado'],
  entregado: [],
  cancelado: [],
};

export function esEstadoPedidoValido(valor: unknown): valor is EstadoPedido {
  return typeof valor === 'string' && (ESTADOS_PEDIDO as readonly string[]).includes(valor);
}

export function puedeCambiarEstado(actual: EstadoPedido, nuevo: EstadoPedido): boolean {
  return TRANSICIONES_VALIDAS[actual].includes(nuevo);
}

export function cambiarEstadoPedido(actual: EstadoPedido, nuevo: EstadoPedido): EstadoPedido {
  if (!puedeCambiarEstado(actual, nuevo)) {
    throw new Error(`Transición de estado inválida: ${actual} -> ${nuevo}`);
  }
  return nuevo;
}
