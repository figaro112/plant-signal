// PlantSignal 3D viewer source. Edit this file, then rebuild the bundle that index.html loads:
//   npx esbuild prototypes/model/viewer.src.js --bundle --minify --format=iife --alias:three=./prototypes/vendor/three.module.js --outfile=prototypes/model/viewer.js
// The bundle is a classic script, so the page also works when opened directly from disk (file://).
// Models come from models-data.js (written by models/build_model.py); over HTTP the GLB files are a fallback.
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/addons/loaders/GLTFLoader.js';
import {OrbitControls} from '../vendor/addons/controls/OrbitControls.js';
import {RoomEnvironment} from '../vendor/addons/environments/RoomEnvironment.js';

const VIEWS = {
  closed: {file: 'base-unit.glb', dir: [.75, .55, 1]},
  opened: {file: 'base-unit-exploded.glb', dir: [.75, .6, 1]},
  pot: {file: 'sensor-cap-on-pot.glb', dir: [.55, .75, 1]},
};
const EMBEDDED = window.PLANTSIGNAL_GLB || {};

const holder = document.getElementById('view'), scene = new THREE.Scene();
scene.background = new THREE.Color('#f5f4ed');
const camera = new THREE.PerspectiveCamera(33, 1, .01, 20);
const renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, preserveDrawingBuffer: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
holder.prepend(renderer.domElement);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .7;
scene.add(new THREE.HemisphereLight(0xffffff, 0xb4b5a7, .65));
const key = new THREE.DirectionalLight(0xfff9e8, 2.5); key.position.set(-.3, .65, .4); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, {left: -.4, right: .4, top: .5, bottom: -.3, near: .01, far: 2});
key.shadow.bias = -.00015; scene.add(key);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshStandardMaterial({color: '#f1f0e7', roughness: 1}));
floor.rotation.x = -Math.PI / 2; floor.position.y = -.0015; floor.receiveShadow = true; scene.add(floor);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.minDistance = .15; controls.maxDistance = 1.5; controls.maxPolarAngle = Math.PI * .49;

const loader = new GLTFLoader(), cache = {};
let root = null, current = 'closed', home = null;
const loading = document.getElementById('loading');

function frame(view) {
  const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3());
  const r = box.getBoundingSphere(new THREE.Sphere()).radius;
  const d = new THREE.Vector3(...VIEWS[view].dir).normalize().multiplyScalar(r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.05);
  home = {pos: c.clone().add(d), target: c};
  camera.position.copy(home.pos); controls.target.copy(home.target); controls.update();
}
function fail(error) {
  loading.textContent = 'Model could not load. Check that models-data.js is next to this page, or open it through a local HTTP server.';
  console.error(error);
}
function prepare(gltf, view) {
  const s = gltf.scene; s.rotation.x = -Math.PI / 2;
  s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.geometry.computeVertexNormals(); } });
  const w = new THREE.Group(); w.add(s); cache[view] = w; return w;
}
function base64ToBuffer(b64) {
  const bin = atob(b64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
function show(view) {
  current = view; window.modelReady = false; document.body.classList.remove('ready');
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  document.getElementById('download').href = '../../models/' + VIEWS[view].file;
  const done = g => {
    if (current !== view) return;
    if (root) scene.remove(root);
    root = g; scene.add(root);
    const box = new THREE.Box3().setFromObject(root); root.position.y -= box.min.y;
    frame(view); document.body.classList.add('ready'); window.modelReady = true; window.modelView = view;
  };
  if (cache[view]) return done(cache[view]);
  const file = VIEWS[view].file;
  if (EMBEDDED[file]) loader.parse(base64ToBuffer(EMBEDDED[file]), '', g => done(prepare(g, view)), fail);
  else loader.load('../../models/' + file, g => done(prepare(g, view)), undefined, fail);
}
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => show(b.dataset.view));
document.getElementById('reset').onclick = () => {
  if (!home) return; camera.position.copy(home.pos); controls.target.copy(home.target); controls.update();
};
function size() {
  const r = holder.getBoundingClientRect(); renderer.setSize(r.width, r.height);
  camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
}
new ResizeObserver(size).observe(holder); size();
(function loop() { controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop); })();
window.PlantSignalModel = {scene, camera, controls, renderer, show};
show('closed');
