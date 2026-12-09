type Rgba = [number, number, number, number];
type Vec3 = [number, number, number];

class MeshBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];

  private pushTri(a: Vec3, b: Vec3, c: Vec3, rgba: Rgba) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    const r = rgba[0] / 255;
    const g = rgba[1] / 255;
    const bl = rgba[2] / 255;
    const al = rgba[3] / 255;

    for (const p of [a, b, c]) {
      this.positions.push(p[0], p[1], p[2]);
      this.normals.push(nx, ny, nz);
      this.colors.push(r, g, bl, al);
    }
  }

  private pushQuad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, rgba: Rgba) {
    this.pushTri(a, b, c, rgba);
    this.pushTri(a, c, d, rgba);
  }

  /** Axis-aligned or pitched box in scooter coordinates (+X East/Right, +Y North/Forward, +Z Up) */
  addBox(
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    rgba: Rgba,
    pitchRad = 0,
    yawRad = 0,
  ) {
    const hx = sx / 2;
    const hy = sy / 2;
    const hz = sz / 2;
    const cosP = Math.cos(pitchRad);
    const sinP = Math.sin(pitchRad);
    const cosY = Math.cos(yawRad);
    const sinY = Math.sin(yawRad);

    const rot = (x: number, y: number, z: number): Vec3 => {
      // Pitch around X axis, then yaw around Z axis
      const y1 = y * cosP - z * sinP;
      const z1 = y * sinP + z * cosP;
      const x2 = x * cosY - y1 * sinY;
      const y2 = x * sinY + y1 * cosY;
      return [cx + x2, cy + y2, cz + z1];
    };

    const p000 = rot(-hx, -hy, -hz);
    const p100 = rot(hx, -hy, -hz);
    const p110 = rot(hx, hy, -hz);
    const p010 = rot(-hx, hy, -hz);
    const p001 = rot(-hx, -hy, hz);
    const p101 = rot(hx, -hy, hz);
    const p111 = rot(hx, hy, hz);
    const p011 = rot(-hx, hy, hz);

    this.pushQuad(p001, p101, p111, p011, rgba); // Top
    this.pushQuad(p010, p110, p100, p000, rgba); // Bottom
    this.pushQuad(p100, p110, p111, p101, rgba); // Right (+X)
    this.pushQuad(p010, p000, p001, p011, rgba); // Left (-X)
    this.pushQuad(p010, p011, p111, p110, rgba); // Front (+Y)
    this.pushQuad(p000, p100, p101, p001, rgba); // Back (-Y)
  }

  /** Horizontal wheel cylinder along X axis (rolling along +Y) */
  addWheel(cx: number, cy: number, cz: number, radius: number, width: number, rgba: Rgba, segments = 14) {
    const hx = width / 2;
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      const y0 = cy + Math.cos(a0) * radius;
      const z0 = cz + Math.sin(a0) * radius;
      const y1 = cy + Math.cos(a1) * radius;
      const z1 = cz + Math.sin(a1) * radius;

      const l0: Vec3 = [cx - hx, y0, z0];
      const l1: Vec3 = [cx - hx, y1, z1];
      const r0: Vec3 = [cx + hx, y0, z0];
      const r1: Vec3 = [cx + hx, y1, z1];

      // Tread face
      this.pushQuad(l0, r0, r1, l1, rgba);
      // Left & right hubcaps
      this.pushTri([cx - hx, cy, cz], l1, l0, rgba);
      this.pushTri([cx + hx, cy, cz], r0, r1, rgba);
    }
  }

  /** UV sphere for helmet / rounded head */
  addSphere(cx: number, cy: number, cz: number, radius: number, rgba: Rgba, rings = 8, sectors = 12) {
    const pt = (latIdx: number, lonIdx: number): Vec3 => {
      const phi = (latIdx / rings) * Math.PI - Math.PI / 2;
      const theta = (lonIdx / sectors) * Math.PI * 2;
      return [
        cx + radius * Math.cos(phi) * Math.cos(theta),
        cy + radius * Math.cos(phi) * Math.sin(theta),
        cz + radius * Math.sin(phi),
      ];
    };
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < sectors; j++) {
        const a = pt(i, j);
        const b = pt(i, j + 1);
        const c = pt(i + 1, j + 1);
        const d = pt(i + 1, j);
        this.pushQuad(a, b, c, d, rgba);
      }
    }
  }

  build() {
    return {
      attributes: {
        POSITION: { value: new Float32Array(this.positions), size: 3 },
        NORMAL: { value: new Float32Array(this.normals), size: 3 },
        COLOR_0: { value: new Float32Array(this.colors), size: 4 },
      },
    };
  }
}

function createSwiggyScooterMesh(accent: Rgba, darkAccent: Rgba) {
  const b = new MeshBuilder();
  const tire: Rgba = [20, 26, 38, 255];
  const rim: Rgba = [203, 213, 225, 255];
  const white: Rgba = [248, 250, 252, 255];
  const darkMetal: Rgba = [51, 65, 85, 255];
  const headlight: Rgba = [254, 240, 138, 255];
  const visor: Rgba = [15, 23, 42, 255];

  // 1. Real circular front & rear wheels + metallic rims (open air gap under frame!)
  b.addWheel(0, 1.05, 0.36, 0.36, 0.22, tire, 16);
  b.addWheel(0, 1.05, 0.36, 0.18, 0.24, rim, 12);
  b.addWheel(0, -0.95, 0.36, 0.36, 0.24, tire, 16);
  b.addWheel(0, -0.95, 0.36, 0.18, 0.26, rim, 12);

  // 2. Step-through scooter floorboard & rear engine cowl
  b.addBox(0, 0.12, 0.38, 0.44, 1.12, 0.14, darkMetal);
  b.addBox(0, -0.82, 0.72, 0.56, 0.88, 0.46, white);
  // Taillight bar
  b.addBox(0, -1.27, 0.82, 0.32, 0.06, 0.1, [239, 68, 68, 255]);

  // 3. Front fork, angled apron shield, handlebars & glowing headlight
  b.addBox(0, 0.88, 0.78, 0.14, 0.14, 0.85, darkMetal, -0.22);
  b.addBox(0, 0.74, 0.88, 0.48, 0.26, 0.86, white, -0.2);
  b.addBox(0, 0.74, 1.38, 0.92, 0.1, 0.1, darkMetal); // Handlebars
  b.addBox(-0.42, 0.74, 1.38, 0.16, 0.12, 0.12, accent); // Left grip
  b.addBox(0.42, 0.74, 1.38, 0.16, 0.12, 0.12, accent); // Right grip
  b.addBox(0, 0.96, 1.24, 0.24, 0.14, 0.16, headlight, -0.15); // Headlight

  // 4. Padded black scooter seat
  b.addBox(0, -0.18, 1.0, 0.44, 0.72, 0.16, visor);

  // 5. Rear insulated Swiggy delivery box with white lid stripe
  b.addBox(0, -0.86, 1.34, 0.58, 0.58, 0.62, accent);
  b.addBox(0, -0.86, 1.67, 0.6, 0.6, 0.08, white);

  // 6. Rider legs, leaning jacket torso & arms gripping handlebars
  b.addBox(-0.18, 0.24, 0.74, 0.15, 0.18, 0.6, visor, -0.28); // Left leg
  b.addBox(0.18, 0.24, 0.74, 0.15, 0.18, 0.6, visor, -0.28); // Right leg
  b.addBox(0, -0.02, 1.44, 0.52, 0.34, 0.72, darkAccent, 0.22); // Torso leaning forward
  b.addBox(-0.3, 0.38, 1.48, 0.12, 0.68, 0.12, accent, -0.25, 0.18); // Left arm
  b.addBox(0.3, 0.38, 1.48, 0.12, 0.68, 0.12, accent, -0.25, -0.18); // Right arm

  // 7. Spherical Swiggy rider helmet + visor
  b.addSphere(0, 0.12, 2.02, 0.24, accent, 8, 12);
  b.addBox(0, 0.31, 1.99, 0.28, 0.14, 0.14, visor);

  return b.build();
}

export const SWIGGY_SCOOTER_MESH_OFF = createSwiggyScooterMesh(
  [252, 128, 25, 255],
  [194, 65, 12, 255],
);

export const SWIGGY_SCOOTER_MESH_ON = createSwiggyScooterMesh(
  [52, 211, 153, 255],
  [5, 150, 105, 255],
);
