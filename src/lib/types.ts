export type EstadoVehiculo = "disponible" | "reservado" | "vendido";

export type Vehiculo = {
  id: string;
  slug: string;
  nombre: string;
  marca: string;
  modelo: string;
  anio: number;
  kilometraje: string;
  combustible: string;
  transmision: string;
  motor: string | null;
  tipo: string | null;
  descripcion: string | null;
  precio_texto: string;
  /** Precio real que maneja el equipo, solo para el panel admin: no se publica ni lo ve el cliente ni el bot. */
  precio_interno?: string | null;
  cover_image_url: string | null;
  imagenes: string[];
  videos: string[];
  estado: EstadoVehiculo;
  badge: string | null;
  promocionado_reel: boolean;
  created_at: string;
  deleted_at: string | null;
  sold_at: string | null;
  sale_price: number | null;
  sale_notes: string | null;
  /** Foto de la llave física (bucket vehiculos-posse, carpeta llaves/). Solo la usa el panel. */
  key_image_url: string | null;
  /** Patente en mayúsculas y sin espacios. Solo la usa el panel. */
  patente: string | null;
};
