// Datos en memoria para la clase: reemplazan a la base PostgreSQL del proyecto.
export interface Producto {
  id: number;
  cooperativaId: number;
  nombre: string;
  precio: number;
  stock: number;
}

export interface Cooperativa {
  id: number;
  nombre: string;
}

export const COOPERATIVAS: Cooperativa[] = [
  { id: 1, nombre: 'Tejedoras de Purmamarca' },
  { id: 2, nombre: 'Queseros de Tilcara' },
  { id: 3, nombre: 'Artesanos de Humahuaca' },
  { id: 4, nombre: 'Cooperativa recién creada' },
];

const PRODUCTOS_INICIALES: Producto[] = [
  { id: 1, cooperativaId: 1, nombre: 'Poncho de llama', precio: 45000, stock: 15 },
  { id: 2, cooperativaId: 1, nombre: 'Bufanda de alpaca', precio: 18000, stock: 20 },
  { id: 3, cooperativaId: 2, nombre: 'Queso de cabra', precio: 9500, stock: 30 },
  { id: 4, cooperativaId: 3, nombre: 'Vasija de cerámica', precio: 22000, stock: 10 },
  { id: 5, cooperativaId: 3, nombre: 'Máscara de carnaval', precio: 31000, stock: 5 },
];

let productos: Producto[] = PRODUCTOS_INICIALES.map((p) => ({ ...p }));

export const TAMANO_PAGINA = 20;

export function existeCooperativa(id: number): boolean {
  return COOPERATIVAS.some((c) => c.id === id);
}

export function buscarProducto(id: number): Producto | undefined {
  return productos.find((p) => p.id === id);
}

export function descontarStock(id: number, cantidad: number): boolean {
  const producto = productos.find((p) => p.id === id);
  if (!producto || producto.stock < cantidad) {
    return false;
  }
  producto.stock -= cantidad;
  return true;
}

export function productosDeCooperativa(cooperativaId: number, pagina: number): Producto[] {
  const desde = (pagina - 1) * TAMANO_PAGINA;
  return productos.filter((p) => p.cooperativaId === cooperativaId).slice(desde, desde + TAMANO_PAGINA);
}

export function borrarProducto(id: number): boolean {
  const antes = productos.length;
  productos = productos.filter((p) => p.id !== id);
  return productos.length < antes;
}

export function reiniciarDatos(): void {
  productos = PRODUCTOS_INICIALES.map((p) => ({ ...p }));
}
