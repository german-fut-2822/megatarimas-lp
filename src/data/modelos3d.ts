// Geometría isométrica (divs + transform 3D) para las ilustraciones de producto,
// portada del mockup que compartió el cliente. Cada "cubo" es una caja con hasta
// 4 caras (frente, dos lados, tapa) posicionada en un espacio 3D vía translateZ.

export interface Cara {
  l: number;
  t: number;
  w: number;
  h: number;
  bg: string;
  tr: string;
}

export interface Cubo {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  faces: Cara[];
}

export type TipoModelo3D = 'pallet' | 'custom' | 'export' | 'auto' | 'crate' | 'lumber';

function wood(fw: number, fh: number, shade: number, nails: boolean): string {
  const dir = fw >= fh ? '180deg' : '90deg';
  const along = fw >= fh ? '90deg' : '180deg';
  const layers: string[] = [];
  if (nails) {
    const at = fw >= fh ? ['7% 50%', '50% 50%', '93% 50%'] : ['50% 7%', '50% 50%', '50% 93%'];
    at.forEach((pos) =>
      layers.push(`radial-gradient(circle at ${pos}, rgba(85,72,60,0.75) 0 1.3px, transparent 1.8px)`)
    );
  }
  layers.push(`linear-gradient(rgba(60,30,5,${shade}), rgba(60,30,5,${shade}))`);
  layers.push(`repeating-linear-gradient(${dir}, rgba(140,85,30,0.18) 0 1px, transparent 1px 6px)`);
  layers.push(`repeating-linear-gradient(${dir}, rgba(170,110,50,0.12) 0 3px, transparent 3px 13px)`);
  layers.push(`linear-gradient(${along}, #EFD09C 0%, #E2B97F 35%, #EACA94 60%, #DDB077 100%)`);
  return layers.join(', ');
}

function cube(x: number, y: number, z: number, w: number, h: number, d: number, nails: boolean): Cubo {
  return {
    x,
    y,
    z,
    w,
    h,
    faces: [
      { l: 0, t: 0, w, h, bg: wood(w, h, 0.1, false), tr: `translateZ(${d / 2}px)` },
      { l: (w - d) / 2, t: 0, w: d, h, bg: wood(d, h, 0.22, false), tr: `rotateY(90deg) translateZ(${w / 2}px)` },
      { l: (w - d) / 2, t: 0, w: d, h, bg: wood(d, h, 0.26, false), tr: `rotateY(-90deg) translateZ(${w / 2}px)` },
      { l: 0, t: (h - d) / 2, w, h: d, bg: wood(w, d, 0, nails), tr: `rotateX(90deg) translateZ(${h / 2}px)` },
    ],
  };
}

function solid(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  top: string,
  front: string,
  side: string
): Cubo {
  return {
    x,
    y,
    z,
    w,
    h,
    faces: [
      { l: 0, t: 0, w, h, bg: front, tr: `translateZ(${d / 2}px)` },
      { l: (w - d) / 2, t: 0, w: d, h, bg: side, tr: `rotateY(90deg) translateZ(${w / 2}px)` },
      { l: (w - d) / 2, t: 0, w: d, h, bg: side, tr: `rotateY(-90deg) translateZ(${w / 2}px)` },
      { l: 0, t: (h - d) / 2, w, h: d, bg: top, tr: `rotateX(90deg) translateZ(${h / 2}px)` },
    ],
  };
}

function shiftY(lista: Cubo[], dy: number): Cubo[] {
  return lista.map((c) => ({ ...c, y: c.y + dy }));
}

function partesDeTarima() {
  const b: Cubo[] = [];
  const k: Cubo[] = [];
  const s: Cubo[] = [];
  const t: Cubo[] = [];
  const filas = [-95, 0, 95];
  filas.forEach((z) => b.push(cube(0, 48, z, 300, 9, 30, false)));
  [0, 130, 260].forEach((x) => filas.forEach((z) => k.push(cube(x, 18, z, 40, 30, 34, false))));
  [0, 130, 260].forEach((x) => s.push(cube(x, 9, 0, 40, 9, 220, false)));
  const tablas: [number, number][] = [
    [-90, 40],
    [-45, 30],
    [0, 40],
    [45, 30],
    [90, 40],
  ];
  tablas.forEach(([z, d]) => t.push(cube(0, 0, z, 300, 9, d, true)));
  return { b, k, s, t };
}

function cubosTarima(): Cubo[] {
  const partes = partesDeTarima();
  return [...partes.b, ...partes.k, ...partes.s, ...partes.t];
}

function construirModelo(tipo: TipoModelo3D): { cubos: Cubo[]; alto: number } {
  switch (tipo) {
    case 'pallet':
      return { cubos: cubosTarima(), alto: 57 };

    case 'custom':
      return { cubos: [...shiftY(cubosTarima(), 0), ...shiftY(cubosTarima(), 58)], alto: 115 };

    case 'export':
      return {
        cubos: [
          ...cubosTarima(),
          solid(132, 22, 112.6, 36, 22, 1, '#2A1C0E', '#2A1C0E', '#2A1C0E'),
          solid(2, 22, 112.6, 36, 22, 1, '#2A1C0E', '#2A1C0E', '#2A1C0E'),
        ],
        alto: 57,
      };

    case 'auto':
      return {
        cubos: [
          solid(
            30,
            0,
            0,
            240,
            72,
            170,
            'linear-gradient(135deg,#6B6B6B,#575757)',
            'linear-gradient(180deg,#4A4A4A,#3A3A3A)',
            '#333333'
          ),
          solid(30, 30, 85.6, 240, 8, 1, '#F3AF3D', '#F3AF3D', '#F3AF3D'),
          ...shiftY(cubosTarima(), 72),
        ],
        alto: 129,
      };

    case 'crate': {
      const cubos: Cubo[] = [];
      [-70, 0, 70].forEach((z) => cubos.push(cube(0, 72, z, 260, 12, 20, false)));
      cubos.push(cube(0, 66, 0, 260, 6, 170, false));
      [0, 1, 2].forEach((r) => {
        const y = 4 + r * 22;
        cubos.push(cube(0, y, 81, 260, 16, 8, false));
        cubos.push(cube(0, y, -81, 260, 16, 8, false));
        cubos.push(cube(0, y, 0, 8, 16, 154, false));
        cubos.push(cube(252, y, 0, 8, 16, 154, false));
      });
      const postes: [number, number][] = [
        [0, 80],
        [250, 80],
        [0, -80],
        [250, -80],
      ];
      postes.forEach(([x, z]) => cubos.push(cube(x, 0, z, 10, 66, 10, false)));
      return { cubos, alto: 84 };
    }

    case 'lumber': {
      const cubos: Cubo[] = [];
      [0, 1, 2].forEach((nivel) => {
        [-76, -38, 0, 38, 76].forEach((z) => cubos.push(cube(10, nivel * 18, z, 280, 12, 30, false)));
        if (nivel < 2) {
          [26, 143, 260].forEach((x) => cubos.push(cube(x, 12 + nivel * 18, 0, 14, 6, 190, false)));
        }
      });
      return { cubos, alto: 48 };
    }
  }
}

export function generarModelo3D(tipo: TipoModelo3D): { cubos: Cubo[]; alto: number } {
  return construirModelo(tipo);
}
