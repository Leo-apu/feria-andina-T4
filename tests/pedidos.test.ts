import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { reiniciarPedidos } from '../src/datos/pedidos.js';
import { buscarProducto, reiniciarDatos } from '../src/datos/productos.js';

const TOKEN = 'token-de-prueba';

beforeEach(() => {
  reiniciarDatos();
  reiniciarPedidos();
  process.env.TOKEN_ADMIN = TOKEN;
});

describe('POST /pedidos (integración con base de prueba)', () => {
  it('crea un pedido válido (201), aplica reglas de negocio y descuenta stock real', async () => {
    // Bufanda de alpaca: precio 18000, stock inicial 20. 2 unidades = 36000 (< 50000 -> envío 3500)
    const res = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN)
      .send({ cooperativaId: 1, items: [{ productoId: 2, cantidad: 2 }] });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id: 1,
      cooperativaId: 1,
      subtotal: 36000,
      descuento: 0,
      costoEnvio: 3500,
      total: 39500,
      estado: 'pendiente',
    });
    expect(buscarProducto(2)?.stock).toBe(18);
  });

  it('aplica descuento mayorista (10%) y envío gratis desde 50000', async () => {
    // Queso de cabra: precio 9500, stock 30. 10 unidades = 95000 -> 10% desc = 9500 -> subtotalDesc 85500 -> envío 0
    const res = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN)
      .send({ cooperativaId: 2, items: [{ productoId: 3, cantidad: 10 }] });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      subtotal: 95000,
      descuento: 9500,
      costoEnvio: 0,
      total: 85500,
    });
    expect(buscarProducto(3)?.stock).toBe(20);
  });

  it('acepta el límite exacto de stock y rechaza el pedido siguiente (409)', async () => {
    // Máscara de carnaval: stock inicial 5
    const primero = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN)
      .send({ cooperativaId: 3, items: [{ productoId: 5, cantidad: 5 }] });

    expect(primero.status).toBe(201);
    expect(buscarProducto(5)?.stock).toBe(0);

    const segundo = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN)
      .send({ cooperativaId: 3, items: [{ productoId: 5, cantidad: 1 }] });

    expect(segundo.status).toBe(409);
    expect(segundo.body).toEqual({ error: 'Sin stock suficiente' });
  });

  it('rechaza un pedido sin stock suficiente (409) y no descuenta stock de otros ítems', async () => {
    // Producto 1 tiene stock 15; producto 5 tiene stock 5 y se piden 6
    const res = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN)
      .send({
        cooperativaId: 3,
        items: [
          { productoId: 1, cantidad: 2 },
          { productoId: 5, cantidad: 6 },
        ],
      });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Sin stock suficiente' });
    // Atomicidad: el producto 1 no debe haber perdido stock
    expect(buscarProducto(1)?.stock).toBe(15);
    expect(buscarProducto(5)?.stock).toBe(5);
  });

  it('rechaza ítems repetidos del mismo producto cuya suma supera el stock (409)', async () => {
    const res = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN)
      .send({
        cooperativaId: 3,
        items: [
          { productoId: 5, cantidad: 3 },
          { productoId: 5, cantidad: 3 },
        ],
      });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Sin stock suficiente' });
    expect(buscarProducto(5)?.stock).toBe(5);
  });

  it.each([
    ['sin items', { cooperativaId: 1, items: [] }],
    ['cooperativaId inválido', { cooperativaId: 'abc', items: [{ productoId: 1, cantidad: 1 }] }],
    ['cantidad cero', { cooperativaId: 1, items: [{ productoId: 1, cantidad: 0 }] }],
    ['cantidad negativa', { cooperativaId: 1, items: [{ productoId: 1, cantidad: -2 }] }],
    ['cantidad decimal', { cooperativaId: 1, items: [{ productoId: 1, cantidad: 1.5 }] }],
    ['item no objeto', { cooperativaId: 1, items: ['invalido'] }],
  ])('rechaza pedido inválido (%s) con 400', async (_caso, payload) => {
    const res = await request(app).post('/pedidos').set('x-token-admin', TOKEN).send(payload);
    expect(res.status).toBe(400);
  });

  it('rechaza cooperativa o producto inexistente con 404', async () => {
    const sinCoop = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN)
      .send({ cooperativaId: 999, items: [{ productoId: 1, cantidad: 1 }] });
    expect(sinCoop.status).toBe(404);

    const sinProd = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN)
      .send({ cooperativaId: 1, items: [{ productoId: 999, cantidad: 1 }] });
    expect(sinProd.status).toBe(404);
  });

  it('exige token de administración (401)', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({ cooperativaId: 1, items: [{ productoId: 1, cantidad: 1 }] });
    expect(res.status).toBe(401);
  });
});

describe('PATCH /pedidos/:id/estado (integración)', () => {
  it('permite una transición válida (pendiente -> confirmado -> enviado) y rechaza cancelar un enviado (409)', async () => {
    const creado = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN)
      .send({ cooperativaId: 1, items: [{ productoId: 2, cantidad: 1 }] });

    const id = creado.body.id as number;

    const confirmado = await request(app)
      .patch(`/pedidos/${id}/estado`)
      .set('x-token-admin', TOKEN)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });
    expect(confirmado.status).toBe(200);
    expect(confirmado.body.estado).toBe('confirmado');

    const enviado = await request(app)
      .patch(`/pedidos/${id}/estado`)
      .set('x-token-admin', TOKEN)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'enviado' });
    expect(enviado.status).toBe(200);
    expect(enviado.body.estado).toBe('enviado');

    const cancelarEnviado = await request(app)
      .patch(`/pedidos/${id}/estado`)
      .set('x-token-admin', TOKEN)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'cancelado' });
    expect(cancelarEnviado.status).toBe(409);
  });

  it('rechaza id inválido o estado inválido con 400 y pedido inexistente con 404', async () => {
    const idInvalido = await request(app)
      .patch('/pedidos/abc/estado')
      .set('x-token-admin', TOKEN)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });
    expect(idInvalido.status).toBe(400);

    const estadoInvalido = await request(app)
      .patch('/pedidos/1/estado')
      .set('x-token-admin', TOKEN)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'inventado' });
    expect(estadoInvalido.status).toBe(400);

    const inexistente = await request(app)
      .patch('/pedidos/999/estado')
      .set('x-token-admin', TOKEN)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });
    expect(inexistente.status).toBe(404);
  });

  it('OWASP A01: impide que una cooperativa modifique el pedido de otra (devuelve 404 y no cambia el estado)', async () => {
    const creado = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN)
      .send({ cooperativaId: 1, items: [{ productoId: 2, cantidad: 1 }] });

    const id = creado.body.id as number;

    // Atacante autenticado actuando desde cooperativa 3 intenta cancelar el pedido de cooperativa 1
    const ataque = await request(app)
      .patch(`/pedidos/${id}/estado`)
      .set('x-token-admin', TOKEN)
      .set('x-cooperativa-id', '3')
      .send({ estado: 'cancelado' });

    expect(ataque.status).toBe(404);
    expect(ataque.body).toEqual({ error: 'Pedido no encontrado' });

    // Confirmar que el pedido de la cooperativa 1 sigue intacto (pendiente -> confirmado debe seguir funcionando)
    const legitimo = await request(app)
      .patch(`/pedidos/${id}/estado`)
      .set('x-token-admin', TOKEN)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });
    expect(legitimo.status).toBe(200);
    expect(legitimo.body.estado).toBe('confirmado');
  });

  it('OWASP A01: rechaza petición sin header x-cooperativa-id válido', async () => {
    const creado = await request(app)
      .post('/pedidos')
      .set('x-token-admin', TOKEN)
      .send({ cooperativaId: 1, items: [{ productoId: 2, cantidad: 1 }] });

    const sinCoop = await request(app)
      .patch(`/pedidos/${creado.body.id as number}/estado`)
      .set('x-token-admin', TOKEN)
      .send({ estado: 'confirmado' });
    expect(sinCoop.status).toBe(400);
  });
});
