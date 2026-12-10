import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { isExteriorRaycastWall } from './lighting';
import { OcclusionRaycastIndex } from './OcclusionRaycastIndex';

const isDynamicObject = (object: THREE.Object3D): boolean => {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (current.userData.dynamicOccluder === true) return true;
    current = current.parent;
  }
  return false;
};

test('flashlight spatial index retains ray hits and prunes distant cells', () => {
  const scene = new THREE.Scene();
  const material = new THREE.MeshBasicMaterial();
  const blocker = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  blocker.position.set(4, 0, 0);
  const boundaryBlocker = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1, 1), material);
  boundaryBlocker.position.set(5, 0, 0);
  const distant = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  distant.position.set(12, 0, 12);
  scene.add(blocker, boundaryBlocker, distant);
  scene.updateMatrixWorld(true);

  const index = new OcclusionRaycastIndex([blocker, boundaryBlocker, distant], isDynamicObject, 5);
  const candidates = index.queryRay(
    new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(1, 0, 0)),
    8,
    [],
  );
  const hits = new THREE.Raycaster(
    new THREE.Vector3(),
    new THREE.Vector3(1, 0, 0),
    0.25,
    8,
  ).intersectObjects(candidates, false);

  assert.ok(candidates.includes(blocker));
  assert.ok(candidates.includes(boundaryBlocker));
  assert.ok(!candidates.includes(distant));
  assert.equal(hits[0]?.object, blocker);
});

test('dynamic occluders refresh their world transform and remain queryable', () => {
  const scene = new THREE.Scene();
  const dynamicRoot = new THREE.Group();
  dynamicRoot.userData.dynamicOccluder = true;
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.2), new THREE.MeshBasicMaterial());
  doorLeaf.position.set(4, 1, 0);
  dynamicRoot.add(doorLeaf);
  scene.add(dynamicRoot);
  scene.updateMatrixWorld(true);

  const index = new OcclusionRaycastIndex([doorLeaf], isDynamicObject, 5);
  const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(1, 0, 0));
  const candidates: THREE.Object3D[] = [];
  dynamicRoot.position.z = 3;
  index.queryRay(ray, 8, candidates);
  assert.ok(candidates.includes(doorLeaf));
  assert.equal(doorLeaf.matrixWorld.elements[14], 3);

  dynamicRoot.position.z = 0;
  index.queryRay(ray, 8, candidates);
  const hits = new THREE.Raycaster(new THREE.Vector3(), ray.direction, 0.25, 8)
    .intersectObjects(candidates, false);
  assert.equal(hits[0]?.object, doorLeaf);
});

test('basement perimeter walls are classified as exterior portal occluders', () => {
  assert.equal(isExteriorRaycastWall({ id: 'b_cellar_e' }), true);
  assert.equal(isExteriorRaycastWall({ id: 'ext_north' }), true);
  assert.equal(isExteriorRaycastWall({ id: 'ob_cellar_boiler' }), false);
  assert.equal(isExteriorRaycastWall({ name: 'anonymous' }), false);
});
