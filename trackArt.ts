import * as T from "three";
import { sky } from "./sky";
import { track as data, course } from "./courses";
type Sample = (s: number, x?: number, y?: number) => T.Vector3;
function painted(
  w: number,
  h: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  paint(cv.getContext("2d")!);
  const tx = new T.CanvasTexture(cv);
  tx.colorSpace = T.SRGBColorSpace;
  tx.wrapS = tx.wrapT = T.RepeatWrapping;
  tx.anisotropy = 4;
  return tx;
}
export function panorama(scene: T.Scene) {
  const horizon = document.createElement("canvas");
  sky(horizon);
  const map = new T.CanvasTexture(horizon);
  map.wrapS = T.RepeatWrapping;
  const material = new T.ShaderMaterial({
    uniforms: { picture: { value: map }, ofs: { value: new T.Vector4() } },
    depthTest: true,
    depthWrite: false,
    vertexShader:
      "varying vec2 v;void main(){v=uv-.5;gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader: `varying vec2 v;uniform sampler2D picture;uniform vec4 ofs;
   void main(){
    vec2 p=mat2(cos(ofs.z),-sin(ofs.z),sin(ofs.z),cos(ofs.z))*vec2(v.x*ofs.x,v.y);
    gl_FragColor=texture2D(picture,vec2(.5+ofs.y+p.x*.18,clamp(.565+p.y*.68+ofs.w,.001,.999)));
   }`,
  });
  const skybox = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  skybox.frustumCulled = false;
  skybox.renderOrder = 1000;
  scene.add(skybox);
  return (aspect: number, yaw: number, roll: number, slope: number) =>
    material.uniforms.ofs.value.set(
      aspect,
      yaw / (2 * Math.PI),
      roll,
      slope * 0.54,
    );
}
function surface(kind: number) {
  let seed = 5;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const factor = kind === 0 ? 2 : 1;
  return painted(1024 * factor, 1024 * factor, (c) => {
    c.scale(factor, factor);
    c.fillStyle = (
      [
        ["#e6a970", "#39a8b5", "#42466e"],
        ["#c9835d", "#267baf", "#473c6e"],
        ["#372a66", "#0e2a5e", "#170b38"], // neon asphalt / glow water / tunnel
        ["#e8f2fa", "#7fc4e8", "#5e7ea6"], // snow / ice / tunnel
      ][course] ?? ["#e6a970", "#39a8b5", "#42466e"]
    )[kind];
    c.fillRect(0, 0, 1024, 1024);
    if (kind === 1) {
      // Interlocking, translucent water crests. Tile the displaced ends.
      for (let j = 0; j < 78; j++) {
        const x = rand() * 1024,
          y = rand() * 1024,
          w = 22 + rand() * 55;
        for (const ox of [-1024, 0, 1024]) {
          for (const oy of [0, -1024]) {
            for (let l = 0; l < 3; l++) {
              const v = y + oy + l * 7;
              c.beginPath();
              c.moveTo(x + ox - w, v);
              c.bezierCurveTo(
                x + ox - 0.38 * w,
                v + 26,
                x + ox + 0.32 * w,
                v - 18,
                x + ox + w,
                v,
              );
              c.bezierCurveTo(
                x + ox + 0.32 * w,
                v - 11 + l,
                x + ox - 0.38 * w,
                v + 28 + l,
                x + ox - w,
                v,
              );
              c.fillStyle = l ? "#acfff81f" : "#effffc57";
              c.fill();
            }
          }
        }
      }
      for (let j = 0; j < 520; j++) {
        const x = rand() * 1024,
          y = rand() * 1024,
          l = rand() * 200;
        c.fillStyle = j % 3 ? "#067d981c" : "#cbffef34";
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 2 + rand() * 5, y - l * 0.34);
        c.lineTo(x + rand() * 6, y - l);
        c.fill();
      }
    } else {
      for (let j = 0; j < 8; j++) {
        const x = j * 128;
        c.fillStyle = j % 2 ? "#ffffdd09" : "#a34e490d";
        c.fillRect(x, 0, 128, 1024);
        for (let k = 0; k < 4; k++) {
          const y = k * 256 + (j % 2) * 128;
          c.fillStyle = kind ? "#201c3b66" : "#7f403567";
          c.fillRect(x, y, 128, 1.8);
          c.fillStyle = "#ffedcd5c";
          c.fillRect(x, y + 2, 128, 1.2);
          for (let a of [9, 119]) {
            c.fillStyle = "#64353e75";
            c.fillRect(x + a, y + 7, 2.4, 2.4);
          }
        }
        c.fillStyle = kind ? "#282441" : "#a86642";
        c.fillRect(x, 0, 1.7, 1024);
        c.fillStyle = "#fff7c552";
        c.fillRect(x + 2, 0, 1.6, 1024);
      }
      // Tapered lines around the knots in individual planks.
      for (let j = 0; j < 8; j++) {
        const start = 128 * j;
        for (let pass = 0; pass < 4; pass++) {
          const base = pass * 256 + (j % 2) * 128;
          const x = start + 31 + rand() * 57,
            y = base + 76 + rand() * 91;
          const hue = kind ? "#ffc4820e" : j % 3 ? "#984c361a" : "#984c3620";
          for (let l = 0; l < 4; l++) {
            c.beginPath();
            c.ellipse(x, y, 2 + l * 2.7, 7 + l * 6, 0.06, 0, Math.PI * 2);
            c.lineWidth = 0.85 + rand() * 1.1;
            c.strokeStyle = hue;
            c.stroke();
          }
          for (let i = 0; i < 34; i++) {
            const sx = start + 6 + rand() * 116,
              sy = base + rand() * 40,
              ex = sx + rand() * 7 - 3,
              ey = base + 246 - rand() * 49;
            const off = Math.sign(sx - x) * Math.max(0, 30 - Math.abs(x - sx));
            c.beginPath();
            c.moveTo(sx, sy);
            c.bezierCurveTo(
              sx - 3,
              sy + 22,
              sx + off,
              y - 57,
              sx + off * 0.62,
              y,
            );
            c.quadraticCurveTo(ex + 1, y + 38, ex, ey);
            c.quadraticCurveTo(ex + rand() * 4, y + 38, sx + off * 0.62 + 1, y);
            c.bezierCurveTo(sx + off, y - 57, sx + 2, sy + 24, sx, sy);
            c.fillStyle = i % 4 ? hue : "#fff5d52d";
            c.fill();
          }
        }
      }
      for (let j = 0; j < 2400; j++) {
        c.fillStyle = j % 2 ? "#843e3014" : "#fff9e512";
        c.fillRect(
          rand() * 1024,
          rand() * 1024,
          0.6 + rand() * 1.8,
          rand() * 96,
        );
      }
      if (!kind)
        for (let j of [231, 418, 606, 793])
          for (let i = 0; i < 2; i++) {
            c.fillStyle = "#fff2bfac";
            c.fillRect(j - 3, 512 * i, 6, 171);
          }
      if (kind) {
        for (let i = 0; i < 3; i++) {
          const g = c.createLinearGradient(0, i * 512 - 160, 0, i * 512 + 160);
          g.addColorStop(0, "#ff453100");
          g.addColorStop(0.5, "#ff624247");
          g.addColorStop(1, "#ff453100");
          c.fillStyle = g;
          c.fillRect(0, i * 512 - 160, 1024, 320);
        }
      }
    }
    for (const a of [0, 1]) {
      c.save();
      if (a) {
        c.translate(1024, 0);
        c.scale(-1, 1);
      }
      const g = c.createLinearGradient(0, 0, 150, 0);
      g.addColorStop(0, "#231532b8");
      g.addColorStop(1, "#22143400");
      c.fillStyle = g;
      c.fillRect(0, 0, 150, 1024);
      c.fillStyle = "#392137";
      c.fillRect(0, 0, 60, 1024);
      c.fillStyle = kind === 2 ? "#f55435" : "#c03229";
      c.fillRect(3, 0, 49, 1024);
      c.fillStyle = kind === 2 ? "#ffcd53" : "#fff3cf";
      c.fillRect(56, 0, 8, 1024);
      c.fillStyle = "#ffcb5a";
      c.fillRect(32, 0, 2.4, 1024);
      c.fillRect(48, 0, 1, 1024);
      c.fillStyle = "#ffec94";
      for (let i = 0; i < 32; i++) {
        c.beginPath();
        c.moveTo(41, i * 32 + 4);
        c.lineTo(46, i * 32 + 16);
        c.lineTo(41, i * 32 + 28);
        c.lineTo(36, i * 32 + 16);
        c.fill();
      }
      for (let j = 0; j < 8; j++) {
        c.fillStyle = j % 2 ? "#fff3d4" : "#e83b22";
        c.fillRect(4, j * 128, 25, 128);
        c.fillStyle = "#28142a42";
        c.beginPath();
        c.moveTo(0, j * 128 + 53);
        c.lineTo(117, j * 128 + 11);
        c.lineTo(104, j * 128 + 28);
        c.lineTo(0, j * 128 + 73);
        c.fill();
      }
      c.restore();
    }
  });
}
export function road(scene: T.Scene, point: Sample) {
  const wood = surface(0),
    water = surface(1),
    tunnel = surface(2);
  const uniforms = { time: { value: 0 } };
  const [wa, wb] = data.water,
    [ta, tb] = data.tunnel;
  for (const [from, to, map] of [
    [0, wa, wood],
    [wa, wb, water],
    [wb, ta, wood],
    [ta, tb, tunnel],
    [tb, data.length, wood],
  ] as const) {
    const pos: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    for (let i = from; i <= to; i += 2) {
      for (const x of [-data.width / 2, data.width / 2]) {
        pos.push(...point(i, x).toArray());
        uv.push(x < 0 ? 0 : 1, i / 16);
      }
      if (i < to) {
        let a = i - from;
        indices.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    const mat = new T.MeshBasicMaterial({ map, side: T.DoubleSide });
    if (map === water)
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = uniforms.time;
        shader.fragmentShader =
          "uniform float uTime;\n" +
          shader.fragmentShader.replace(
            "#include <map_fragment>",
            `
   vec2 st=vMapUv;
   float t=uTime;
   float edge=smoothstep(.058,.093,min(st.x,1.-st.x));
   st.x+=edge*(sin(st.y*56.+t*3.)+sin(st.y*25.-t*1.6))*.003;
   st.y+=t*.08;
   vec3 surf=texture2D(map,st).rgb;
   if (edge < 1.) surf = mix(texture2D(map,vMapUv).rgb,surf,edge);
   float shimmer=sin(st.x*30.+st.y*120.+t*4.)+cos(st.x*28.-st.y*98.+t*1.7);
   surf+=edge*(.28*smoothstep(1.78,2.,shimmer)+.022*shimmer);
   diffuseColor.rgb*=surf;
   `,
          );
      };
    scene.add(new T.Mesh(geo, mat));
  }
  return (t: number) => (uniforms.time.value = t);
}
export function tunnelSkin(scene: T.Scene, point: Sample) {
  const [a, b] = data.tunnel,
    geo = new T.BufferGeometry(),
    pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  for (let s = a; s <= b; s += 2) {
    for (let j = 0; j <= 32; j++) {
      const k = (Math.PI * j) / 32,
        i = pos.length / 3;
      pos.push(
        ...point(s, 10.12 * Math.cos(k), 10.12 * Math.sin(k) - 0.08).toArray(),
      );
      uv.push(j / 8, (s - a) / 8);
      if (j < 32 && s < b) idx.push(i, i + 1, i + 33, i + 1, i + 34, i + 33);
    }
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const map = painted(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    (course === 2
      ? ["#ff2fd6", "#3d1470", "#0a0625", "#12002e", "#0077ff", "#00e5ff"]
      : course === 3
        ? ["#bfe6ff", "#5e7ea6", "#2c4a6e", "#1d3550", "#7fc4e8", "#ffffff"]
        : ["#fa432c", "#61263d", "#252749", "#191f3e", "#552441", "#e62a31"]
    ).forEach(
      (col, j) => g.addColorStop(j / 5, col),
    );
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 8; j++) {
      c.fillStyle = "#1517358f";
      c.fillRect(j * 64, 0, 3, 512);
      c.fillStyle = "#fff6d22c";
      c.fillRect(j * 64 + 3, 0, 1, 512);
    }
    for (const j of [10, 497]) {
      c.fillStyle = "#ff5441";
      c.fillRect(0, j, 512, 6);
    }
    for (let i = 0; i < 2; i++) {
      c.fillStyle = "#171933";
      c.fillRect(128 + i * 256 - 18, 38, 36, 128);
      c.fillStyle = "#fb8056";
      c.fillRect(128 + i * 256 - 12, 44, 24, 116);
      c.fillStyle = "#fff4c3";
      c.fillRect(128 + i * 256 - 9, 46, 18, 112);
    }
  });
  scene.add(
    new T.Mesh(geo, new T.MeshBasicMaterial({ map, side: T.DoubleSide })),
  );
}
export function banner() {
  const map = painted(1024, 192, (c) => {
    c.fillStyle = "#1b1b38";
    c.fillRect(0, 0, 1024, 192);
    c.strokeStyle = "#ffb437";
    c.lineWidth = 7;
    c.strokeRect(10, 10, 1004, 172);
    c.fillStyle = "#fff4d8";
    c.textAlign = "center";
    c.font = '142px "Racing Sans One",sans-serif';
    c.fillText("SORA RUSH", 512, 144, 714);
    for (const x of [91, 933]) {
      for (let i = 0; i < 5; i++) {
        c.save();
        c.translate(x, 96);
        c.rotate((Math.PI * 2 * i) / 5);
        c.fillStyle = "#ff4140";
        c.beginPath();
        c.ellipse(0, -29, 18, 22, 0, 0, 7);
        c.fill();
        c.restore();
      }
      c.fillStyle = "#ffce55";
      c.beginPath();
      c.arc(x, 96, 11, 0, 7);
      c.fill();
    }
  });
  return new T.Mesh(
    new T.PlaneGeometry(6.7, 1.26),
    new T.MeshBasicMaterial({ map }),
  );
}

// A windsock mesh with a sewn mouth, scale pattern and a forked tail.
// Distort only the loose end so each carp stays tethered to its pole.
export function koi(
  scene: T.Scene,
  place: (o: T.Group, s: number, x: number, h: number) => T.Group,
) {
  const material = (color: string, dark: string) => {
    const map = painted(768, 256, (c) => {
      c.fillStyle = color;
      c.fillRect(0, 0, 768, 256);
      c.strokeStyle = "#ffedcd";
      c.lineWidth = 7;
      for (let j = 12; j >= 0; j--)
        for (let i = -1; i <= 5; i++) {
          let u = 210 + j * 44,
            v = (j % 2) * 32 + i * 64;
          c.fillStyle = j % 3 === 0 ? dark : color;
          c.beginPath();
          c.arc(u, v, 38, -Math.PI * 0.5, Math.PI * 0.5);
          c.fill();
          c.stroke();
        }
      for (let i = 0; i < 2; i++) {
        let y = i * 128 + 64;
        for (const [rad, col] of [
          [48, "#182240"],
          [41, "#ffeebc"],
          [29, "#1b2440"],
          [8, "#fff7dd"],
        ] as const) {
          c.fillStyle = col;
          c.beginPath();
          c.arc(103 + (rad === 8 ? 8 : 0), y - (rad === 8 ? 8 : 0), rad, 0, 7);
          c.fill();
        }
      }
      c.fillStyle = "#ffeab9";
      c.fillRect(0, 0, 19, 256);
      c.fillRect(180, 0, 12, 256);
      c.fillStyle = "#2a233c";
      c.fillRect(18, 0, 9, 256);
      c.fillRect(198, 0, 6, 256);
    });
    const mat = new T.MeshBasicMaterial({ map, side: T.DoubleSide });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.vertexShader =
        "uniform float uTime;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `vec3 transformed=position;
    transformed.y+=uv.x*(.47*sin(uTime*6.-uv.x*8.)+.22*cos(uTime*3.1-uv.x*3.));
    transformed.z+=uv.x*.44*sin(uTime*4.8-uv.x*5.);`,
        );
    };
    return mat;
  };
  const time = { value: 0 },
    colors = [
      material("#f54734", "#c42530"),
      material("#157391", "#223663"),
      material("#f5a831", "#de4c18"),
    ];
  const pos: number[] = [],
    uv: number[] = [],
    tri: number[] = [];
  for (let i = 0; i <= 22; i++)
    for (let j = 0; j <= 12; j++) {
      const u = i / 22,
        v = j / 12,
        a = v * Math.PI * 2,
        k = pos.length / 3,
        h = 1 - 0.5 * u + 0.22 * Math.sin(5.5 * u),
        tail = Math.max(0, (u - 0.72) / 0.28);
      pos.push(
        6 * u - tail * Math.abs(Math.sin(a)) * 0.88,
        0.71 * Math.cos(a) * (h + tail),
        0.64 * Math.sin(a) * h,
      );
      uv.push(u, v);
      if (i < 22 && j < 12) tri.push(k, k + 1, k + 13, k + 13, k + 1, k + 14);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(tri);
  const pole = new T.CylinderGeometry(0.065, 0.11, 11, 7),
    ink = new T.MeshBasicMaterial({ color: 0x151932 });
  const ball = new T.IcosahedronGeometry(0.2, 1),
    gold = new T.MeshBasicMaterial({ color: 0xffbc42 });
  const groups: T.Group[] = [];
  for (let s = data.water[0] + 44; s < data.water[1]; s += 96) {
    const side = groups.length % 2 ? -1 : 1;
    const g = place(new T.Group(), s, side * 8.6, 0);
    const p = new T.Mesh(pole, ink);
    p.position.y = 4.9;
    g.add(p);
    const cap = new T.Mesh(ball, gold);
    cap.position.y = 10.4;
    g.add(cap);
    colors.forEach((m, i) => {
      const fish = new T.Mesh(geo, m);
      fish.position.y = 9.4 - 2 * i;
      fish.rotation.y = side > 0 ? -2.76 : -0.38;
      fish.scale.setScalar(1.2 - 0.22 * i);
      g.add(fish);
    });
    g.userData.s = s;
    groups.push(g);
    scene.add(g);
  }
  return (t: number, d: number) => {
    time.value = t;
    for (const g of groups) {
      const delta = g.userData.s - d;
      g.visible = delta > -11 && delta < 200;
    }
  };
}
