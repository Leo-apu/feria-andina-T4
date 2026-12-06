import { describe, expect, it } from 'vitest';
import {
  cambiarEstadoPedido,
  ESTADOS_PEDIDO,
  esEstadoPedidoValido,
  puedeCambiarEstado,
  type EstadoPedido,
} from '../src/estadosPedido.js';

describe('estadosPedido · regla de negocio y casos borde', () => {
  describe('límites de cancelación y flujo permitido', () => {
    it.each<[EstadoPedido, EstadoPedido, boolean]>([
      ['pendiente', 'confirmado', true],
      ['pendiente', 'cancelado', true],
      ['confirmado', 'enviado', true],
      ['confirmado', 'cancelado', true], // límite: último estado cancelable
      ['enviado', 'cancelado', false], // límite: primer estado NO cancelable
      ['enviado', 'entregado', true],
    ])('transición %s -> %s debe ser %s', (actual, nuevo, esperado) => {
      expect(puedeCambiarEstado(actual, nuevo)).toBe(esperado);
    });
  });

  describe('estados finales (entregado y cancelado)', () => {
    it.each<EstadoPedido>(ESTADOS_PEDIDO)(
      'no permite salir de entregado hacia %s',
      (destino) => {
        expect(puedeCambiarEstado('entregado', destino)).toBe(false);
        expect(() => cambiarEstadoPedido('entregado', destino)).toThrow(/Transición de estado inválida/);
      },
    );

    it.each<EstadoPedido>(ESTADOS_PEDIDO)(
      'no permite salir de cancelado hacia %s',
      (destino) => {
        expect(puedeCambiarEstado('cancelado', destino)).toBe(false);
        expect(() => cambiarEstadoPedido('cancelado', destino)).toThrow(/Transición de estado inválida/);
      },
    );
  });

  describe('saltos de etapas, retrocesos y mismo estado', () => {
    it.each<[EstadoPedido, EstadoPedido]>([
      ['pendiente', 'enviado'],
      ['pendiente', 'entregado'],
      ['confirmado', 'entregado'],
      ['confirmado', 'pendiente'],
      ['enviado', 'confirmado'],
      ['pendiente', 'pendiente'],
      ['confirmado', 'confirmado'],
      ['enviado', 'enviado'],
    ])('rechaza la transición inválida %s -> %s', (actual, nuevo) => {
      expect(puedeCambiarEstado(actual, nuevo)).toBe(false);
      expect(() => cambiarEstadoPedido(actual, nuevo)).toThrow(/Transición de estado inválida/);
    });

    it('devuelve el nuevo estado cuando la transición es válida', () => {
      expect(cambiarEstadoPedido('pendiente', 'confirmado')).toBe('confirmado');
      expect(cambiarEstadoPedido('confirmado', 'enviado')).toBe('enviado');
      expect(cambiarEstadoPedido('enviado', 'entregado')).toBe('entregado');
    });
  });

  describe('validación de entrada en esEstadoPedidoValido', () => {
    it.each<unknown>(['', null, undefined, 123, {}, [], 'Confirmado', ' enviado ', 'desconocido'])(
      'rechaza valor inválido: %j',
      (valor) => {
        expect(esEstadoPedidoValido(valor)).toBe(false);
      },
    );

    it.each<EstadoPedido>(ESTADOS_PEDIDO)('acepta estado válido: %s', (estado) => {
      expect(esEstadoPedidoValido(estado)).toBe(true);
    });
  });
});
