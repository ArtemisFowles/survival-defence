import { Color, HalfFloatType, LinearMipmapLinearFilter, Matrix4, PerspectiveCamera, Vector2, Vector3, WebGLRenderTarget, type Scene, type Texture, type WebGLRenderer } from 'three';

// Water and wet stone reflect what stands on them: the world is drawn a second time,
// smaller, by a camera below the ground looking up, and the ground lays that picture
// over its wet places.

/** Things only on this layer are left out of reflections. */
export const UNMIRRORED = 1;

/** Shared with the ground's shader. */
export const reflection = {
  mirrorMap: { value: null as Texture | null },
  /** From a place in the world to a place in the picture. */
  mirrorAt: { value: new Matrix4() },
  /** 0 when there is none. */
  mirrorPower: { value: 0 },
};

export class Mirror {
  private readonly picture = new WebGLRenderTarget(1, 1, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  private readonly camera = new PerspectiveCamera();
  private readonly size = new Vector2();
  private drawn = false;

  /** Call after everything has moved. The shadows are those of the last picture drawn. */
  draw(gl: WebGLRenderer, scene: Scene, seen: PerspectiveCamera, on: boolean): void {
    // Shadows do not exist until the first ordinary picture.
    if (!on || !this.drawn) {
      this.drawn = true;
      reflection.mirrorPower.value = 0;
      return;
    }
    gl.getDrawingBufferSize(this.size).multiplyScalar(0.5).floor();
    if (this.picture.width !== this.size.x || this.picture.height !== this.size.y) this.picture.setSize(this.size.x, this.size.y);
    const { camera } = this;
    const ahead = new Vector3(0, 0, -1).applyQuaternion(seen.quaternion);
    const up = new Vector3(0, 1, 0).applyQuaternion(seen.quaternion);
    camera.position.copy(seen.position).setY(-seen.position.y);
    camera.up.set(up.x, -up.y, up.z);
    camera.lookAt(camera.position.x + ahead.x, camera.position.y - ahead.y, camera.position.z + ahead.z);
    camera.updateMatrixWorld();
    camera.projectionMatrix.copy(seen.projectionMatrix);
    camera.projectionMatrixInverse.copy(seen.projectionMatrixInverse);
    reflection.mirrorAt.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

    const { background } = scene;
    const [clear, alpha] = [gl.getClearColor(new Color()), gl.getClearAlpha()];
    scene.background = null;
    gl.setClearColor(0, 0);
    gl.shadowMap.autoUpdate = false;
    gl.setRenderTarget(this.picture);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.shadowMap.autoUpdate = true;
    gl.setClearColor(clear, alpha);
    scene.background = background;
    reflection.mirrorMap.value = this.picture.texture;
    reflection.mirrorPower.value = 1;
  }
}
