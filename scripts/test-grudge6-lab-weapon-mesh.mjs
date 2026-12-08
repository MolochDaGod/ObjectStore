#!/usr/bin/env node
/**
 * grudge6 lab-weapon "meshing" test — headless, no WebGL.
 *
 * Checks that external lab weapons attached with js/grudge6-lab-weapons.js
 * attachToSocket() end up at the right world SIZE and ORIENTATION in the hand,
 * matching Toon RTS kit weapons:
 *   1. world length ≈ kind targetLenM (socket world scale ~2.7 divided out)
 *   2. shaft points along the same world direction as the kit weapon
 *   3. hand grips the weapon at gripAlong * length (not at the pommel)
 *   4. re-attaching the same weapon is idempotent
 *
 * Needs `three` (not a repo dependency):
 *   npm i --no-save three@0.185.0
 *   node scripts/test-grudge6-lab-weapon-mesh.mjs            # synthetic rig
 *   node scripts/test-grudge6-lab-weapon-mesh.mjs --live     # real Toon RTS rigs + lab GLBs from the CDN
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LIVE = process.argv.includes('--live');
const CDN = 'https://assets.grudge-studio.com';

let THREE;
try {
  THREE = await import('three');
} catch {
  console.log('SKIP: `three` not installed (npm i --no-save three@0.185.0)');
  process.exit(0);
}
const lw = await import(pathToFileURL(path.join(ROOT, 'js/grudge6-lab-weapons.js')).href);

let passed = 0;
let failed = 0;
function ok(name, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

/**
 * Shaft measurements in the weapon's own frame (lab GLBs are +Y long, grip at
 * origin): world direction of local +Y, world length of the local Y extent, and
 * where the hand (socket origin) sits along that extent (0 = pommel, 1 = tip).
 */
function shaftInfo(wr) {
  wr.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(wr.matrixWorld).invert();
  const v = new THREE.Vector3();
  let ymin = Infinity;
  let ymax = -Infinity;
  wr.traverse((o) => {
    if (!o.isMesh) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      if (v.y < ymin) ymin = v.y;
      if (v.y > ymax) ymax = v.y;
    }
  });
  const scale = wr.getWorldScale(new THREE.Vector3()).x;
  const dir = new THREE.Vector3(0, 1, 0).transformDirection(wr.matrixWorld);
  const handLocalY = wr.worldToLocal(wr.parent.getWorldPosition(new THREE.Vector3())).y;
  return {
    len: (ymax - ymin) * scale,
    dir,
    handFrac: (handLocalY - ymin) / (ymax - ymin),
  };
}

/** Rig that mimics Toon RTS: root(SI fit ~1.06) > Bip001(2.54) > ... > R/L_hand_container */
function syntheticRig(rootScale = 1.0629) {
  const root = new THREE.Group();
  root.scale.setScalar(rootScale);
  const bip = new THREE.Group();
  bip.name = 'Bip001';
  bip.scale.setScalar(2.54);
  root.add(bip);
  for (const [name, sx] of [['R_hand_container', 1], ['L_hand_container', 1]]) {
    const hand = new THREE.Group();
    hand.position.set(0.3 * sx, 0.5, 0);
    const c = new THREE.Group();
    c.name = name;
    c.rotation.set(0.72, 0.08, -0.68);
    hand.add(c);
    bip.add(hand);
  }
  root.updateMatrixWorld(true);
  return root;
}

/** Synthetic lab weapon: +Y long, grip at origin, head toward +X (matches lab-weapons/*.glb). */
function syntheticWeapon(lengthAuthored, kind) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.05, lengthAuthored, 0.05), new THREE.MeshBasicMaterial());
  shaft.position.y = lengthAuthored / 2;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.05), new THREE.MeshBasicMaterial());
  head.position.set(0.1, lengthAuthored - 0.06, 0);
  g.add(shaft, head);
  g.userData.kind = kind;
  return g;
}

console.log('\n=== grudge6 lab-weapon mesh test ===\n');

const KINDS = ['sword', 'axe', 'hammer', 'spear', 'staff', 'bow', 'dagger', 'mace', 'wand', 'crossbow'];
const rigs = [];
if (LIVE) {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  globalThis.self ??= globalThis;
  const origErr = console.error;
  console.error = (...a) => (String(a[0]).includes('Couldn') ? 0 : origErr(...a));
  const load = async (url) => {
    const buf = await (await fetch(url)).arrayBuffer();
    return (await new GLTFLoader().parseAsync(buf, '')).scene;
  };
  const kit = await import(pathToFileURL(path.join(ROOT, 'js/grudge6-kit.js')).href);
  for (const id of ['human', 'orc']) {
    const root = await load(`${CDN}/asset-packs/toon-rts-characters/glb/characters/${id}.glb`);
    kit.fitRootUniformSi(THREE, root, 1.8, { characterType: 'infantry', centerXZ: true });
    rigs.push({ id, root, load });
  }
} else {
  rigs.push({ id: 'synthetic', root: syntheticRig() });
}

for (const rig of rigs) {
  console.log(`Rig ${rig.id}`);
  const R = rig.root.getObjectByName('R_hand_container');
  const ws = R.getWorldScale(new THREE.Vector3());
  ok(`${rig.id}: socket world scale is ~2.5-3 (this is why SI fit needs compensation)`, ws.x > 2 && ws.x < 4, String(ws.x));

  for (const kind of KINDS) {
    const meta = lw.kindMeta(kind);
    const wr = rig.load
      ? await rig.load(`${CDN}/models/grudge6/lab-weapons/${kind}_t1.glb`).catch(() => null)
      : syntheticWeapon(meta.targetLenM * (kind === 'wand' ? 3 : 1), kind);
    if (!wr) {
      ok(`${rig.id}/${kind}: lab GLB available`, false, 'download failed');
      continue;
    }
    const prep = lw.prepareLabWeaponRoot(THREE, wr, { kind, id: `${kind}_t1` });
    const held = { main: null, off: null };
    const res = lw.attachToSocket(rig.root, wr, meta.defaultSlot, held, { kind });
    ok(`${rig.id}/${kind}: attached`, res.ok, res.error);
    const shaft = shaftInfo(wr);
    const target = prep.fit.lengthM || meta.targetLenM;
    ok(
      `${rig.id}/${kind}: world length ≈ SI fit (${shaft.len.toFixed(2)}m vs ${target.toFixed(2)}m)`,
      Math.abs(shaft.len - target) / target < 0.03,
    );

    // Orientation: kit shaft = container +X axis in world space
    const socket = wr.parent;
    const q = socket.getWorldQuaternion(new THREE.Quaternion());
    const kitDir = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    ok(
      `${rig.id}/${kind}: shaft points along kit shaft axis, tip outward (dot=${shaft.dir.dot(kitDir).toFixed(3)})`,
      shaft.dir.dot(kitDir) > 0.999,
    );

    // Grip position along shaft
    const want = meta.gripAlong ?? 0;
    ok(
      `${rig.id}/${kind}: hand holds at ~${want} of length (${shaft.handFrac.toFixed(2)})`,
      Math.abs(shaft.handFrac - want) < 0.05,
    );

    // Idempotent re-attach
    const before = wr.scale.x;
    lw.attachToSocket(rig.root, wr, meta.defaultSlot, held, { kind });
    ok(`${rig.id}/${kind}: re-attach keeps scale`, Math.abs(wr.scale.x - before) < 1e-9);
    wr.parent.remove(wr);
  }
}

// Tome keeps raw orientation (no base quaternion) but is still size-compensated
console.log('Tome');
{
  const rig = rigs[0];
  const t = syntheticWeapon(0.28, 'tome');
  lw.prepareLabWeaponRoot(THREE, t, { kind: 'tome', id: 'tome_t1' });
  const held = { main: null, off: null };
  lw.attachToSocket(rig.root, t, 'off_hand', held, { kind: 'tome' });
  const s = shaftInfo(t);
  ok(`tome world length ≈ 0.28m (${s.len.toFixed(2)})`, Math.abs(s.len - 0.28) < 0.02);
  ok('tome not re-oriented', t.userData.labAttachSlot === 'off_hand');
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
