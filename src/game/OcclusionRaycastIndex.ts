import * as THREE from 'three';

const DEFAULT_CELL_SIZE = 5;
const BOUNDS_EPSILON = 0.0001;
const DDA_EPSILON = 0.000001;

/**
 * A conservative 3D broad phase for repeated flashlight raycasts. Meshes are
 * inserted into every cell their world-space bounds touch, so traversing the
 * ray's cells cannot omit a possible hit. Animated meshes bypass the grid.
 */
export class OcclusionRaycastIndex {
  private readonly cellSize: number;
  private readonly cells = new Map<string, THREE.Object3D[]>();
  private readonly dynamicObjects: THREE.Object3D[] = [];
  private readonly seen = new Set<THREE.Object3D>();
  private readonly box = new THREE.Box3();

  constructor(
    objects: readonly THREE.Object3D[],
    isDynamic: (object: THREE.Object3D) => boolean,
    cellSize = DEFAULT_CELL_SIZE,
  ) {
    this.cellSize = Math.max(1, cellSize);

    for (const object of objects) {
      if (isDynamic(object) || !(object instanceof THREE.Mesh)) {
        this.dynamicObjects.push(object);
        continue;
      }

      const geometry = object.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      if (!geometry.boundingBox) {
        this.dynamicObjects.push(object);
        continue;
      }

      this.box.copy(geometry.boundingBox).applyMatrix4(object.matrixWorld);
      const minX = this.cellCoordinate(this.box.min.x - BOUNDS_EPSILON);
      const maxX = this.cellCoordinate(this.box.max.x + BOUNDS_EPSILON);
      const minY = this.cellCoordinate(this.box.min.y - BOUNDS_EPSILON);
      const maxY = this.cellCoordinate(this.box.max.y + BOUNDS_EPSILON);
      const minZ = this.cellCoordinate(this.box.min.z - BOUNDS_EPSILON);
      const maxZ = this.cellCoordinate(this.box.max.z + BOUNDS_EPSILON);

      for (let x = minX; x <= maxX; x++) {
        for (let y = minY; y <= maxY; y++) {
          for (let z = minZ; z <= maxZ; z++) {
            const key = this.cellKey(x, y, z);
            let bucket = this.cells.get(key);
            if (!bucket) {
              bucket = [];
              this.cells.set(key, bucket);
            }
            bucket.push(object);
          }
        }
      }
    }
  }

  /** Fill a caller-owned array with unique candidates along the ray segment. */
  queryRay(
    ray: THREE.Ray,
    maxDistance: number,
    result: THREE.Object3D[],
  ): THREE.Object3D[] {
    result.length = 0;
    this.seen.clear();

    // Animated props are few and move independently of the static spatial grid.
    for (const object of this.dynamicObjects) {
      object.updateWorldMatrix(true, false);
      this.addCandidate(object, result);
    }

    const { origin, direction } = ray;
    const size = this.cellSize;
    let x = this.cellCoordinate(origin.x);
    let y = this.cellCoordinate(origin.y);
    let z = this.cellCoordinate(origin.z);

    const stepX = Math.sign(direction.x);
    const stepY = Math.sign(direction.y);
    const stepZ = Math.sign(direction.z);
    const tDeltaX = stepX === 0 ? Infinity : size / Math.abs(direction.x);
    const tDeltaY = stepY === 0 ? Infinity : size / Math.abs(direction.y);
    const tDeltaZ = stepZ === 0 ? Infinity : size / Math.abs(direction.z);
    let tMaxX = this.firstBoundaryDistance(origin.x, x, direction.x, stepX);
    let tMaxY = this.firstBoundaryDistance(origin.y, y, direction.y, stepY);
    let tMaxZ = this.firstBoundaryDistance(origin.z, z, direction.z, stepZ);
    const directionLength = Math.abs(direction.x) + Math.abs(direction.y) + Math.abs(direction.z);
    const maxSteps = Math.ceil((Math.max(0, maxDistance) * directionLength) / size) + 3;

    for (let i = 0; i < maxSteps; i++) {
      const bucket = this.cells.get(this.cellKey(x, y, z));
      if (bucket) {
        for (const object of bucket) this.addCandidate(object, result);
      }

      const nextBoundary = Math.min(tMaxX, tMaxY, tMaxZ);
      if (!Number.isFinite(nextBoundary) || nextBoundary > maxDistance + DDA_EPSILON) break;

      // Advance every tied axis to cover rays that pass exactly through edges
      // or corners without relying on a fragile single-axis tie break.
      if (tMaxX <= nextBoundary + DDA_EPSILON) {
        x += stepX;
        tMaxX += tDeltaX;
      }
      if (tMaxY <= nextBoundary + DDA_EPSILON) {
        y += stepY;
        tMaxY += tDeltaY;
      }
      if (tMaxZ <= nextBoundary + DDA_EPSILON) {
        z += stepZ;
        tMaxZ += tDeltaZ;
      }
    }

    return result;
  }

  private addCandidate(object: THREE.Object3D, result: THREE.Object3D[]): void {
    if (this.seen.has(object)) return;
    this.seen.add(object);
    result.push(object);
  }

  private cellCoordinate(value: number): number {
    return Math.floor(value / this.cellSize);
  }

  private cellKey(x: number, y: number, z: number): string {
    return `${x},${y},${z}`;
  }

  private firstBoundaryDistance(
    origin: number,
    cell: number,
    direction: number,
    step: number,
  ): number {
    if (step === 0) return Infinity;
    const boundary = (step > 0 ? cell + 1 : cell) * this.cellSize;
    return Math.max(0, (boundary - origin) / direction);
  }
}
