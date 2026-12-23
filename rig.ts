import * as T from "three";

// Each rigid part has a single attachment. Keep the existing transform tree
// alive for posing and let the vertex shader draw the whole racer in one pass.
export function bakeRig(root: T.Group): T.Group {
  root.updateMatrixWorld(true);
  const attached = new Map<T.Object3D, number>();
  const positions: number[] = [],
    normals: number[] = [],
    colors: number[] = [],
    boneIndices: number[] = [],
    weights: number[] = [],
    triangles: number[] = [];
  const parts: T.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof T.Mesh) parts.push(o);
  });
  const vec = new T.Vector3(),
    normalMatrix = new T.Matrix3();
  for (const mesh of parts) {
    const bone = mesh.parent!;
    if (!attached.has(bone)) attached.set(bone, attached.size);
    const id = attached.get(bone)!;
    const geometry = mesh.geometry as T.BufferGeometry;
    const p = geometry.getAttribute("position"),
      colorsAttr = geometry.getAttribute("color");
    if (!p) continue;
    if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
    const n = geometry.getAttribute("normal");
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const tint = (mat as T.MeshBasicMaterial).color || new T.Color();
    const reverse = mat.side === T.BackSide;
    const flip = mesh.matrixWorld.determinant() < 0 !== reverse;
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    const offset = positions.length / 3;
    for (let i = 0; i < p.count; i++) {
      vec.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
      positions.push(vec.x, vec.y, vec.z);
      vec.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix);
      if (reverse) vec.negate();
      normals.push(vec.x, vec.y, vec.z);
      if (colorsAttr && mat.vertexColors)
        colors.push(
          tint.r * colorsAttr.getX(i),
          tint.g * colorsAttr.getY(i),
          tint.b * colorsAttr.getZ(i),
        );
      else colors.push(tint.r, tint.g, tint.b);
      boneIndices.push(id, 0, 0, 0);
      weights.push(1, 0, 0, 0);
    }
    const idx = geometry.index;
    const length = idx ? idx.count : p.count;
    for (let i = 0; i < length; i += 3) {
      const a = idx ? idx.getX(i) : i,
        b = idx ? idx.getX(i + 1) : i + 1,
        c = idx ? idx.getX(i + 2) : i + 2;
      triangles.push(
        offset + a,
        offset + (flip ? c : b),
        offset + (flip ? b : c),
      );
      if (mat.side === T.DoubleSide)
        triangles.push(
          offset + a,
          offset + (flip ? b : c),
          offset + (flip ? c : b),
        );
    }
  }
  for (const mesh of parts) mesh.removeFromParent();
  const geo = new T.BufferGeometry();
  for (const [name, arr] of Object.entries({
    position: positions,
    normal: normals,
    color: colors,
  }))
    geo.setAttribute(name, new T.Float32BufferAttribute(arr, 3));
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(boneIndices, 4));
  geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  geo.setIndex(triangles);
  const material = new T.MeshToonMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    vec3 eye=normalize(vViewPosition);
    float edge=1.-smoothstep(.0,.32,abs(dot(eye,normal)));
    float gleam=smoothstep(.954,.99,dot(normal,normalize(eye+vec3(-.6,.76,.35))));
    outgoingLight+=vec3(1.,.88,.75)*(.115*gleam+.14*edge*smoothstep(.12,.65,normal.y));
    #include <opaque_fragment>
  `,
    );
  };
  const skinned = new T.SkinnedMesh(geo, material);
  skinned.add(root);
  // Skeleton samples matrixWorld only. Group pivots are identical to bones here.
  skinned.bind(new T.Skeleton([...attached.keys()] as T.Bone[]));
  skinned.boundingSphere = new T.Sphere(new T.Vector3(0, 1.3, 0), 4);
  const model = new T.Group();
  model.name = root.name;
  model.add(skinned);
  return model;
}
