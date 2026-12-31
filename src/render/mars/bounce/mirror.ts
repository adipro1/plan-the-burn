import {
  BackSide,
  Mesh,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  type WebGLRenderer,
} from 'three';

/** What metal mirrors on the ground of Mars: a dusty sky over red soil. */
export function groundMirror(gl: WebGLRenderer): Texture {
  const scene = new Scene();
  const ball = new Mesh(
    new SphereGeometry(1, 32, 24),
    new ShaderMaterial({
      side: BackSide,
      vertexShader:
        'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 d;
        void main() {
          vec3 n = normalize(d);
          vec3 sky = mix(vec3(0.78, 0.52, 0.33), vec3(0.34, 0.22, 0.15), smoothstep(0.0, 0.8, n.y));
          vec3 soil = mix(vec3(0.42, 0.22, 0.12), vec3(0.24, 0.12, 0.07), smoothstep(0.0, -0.8, n.y));
          gl_FragColor = vec4(mix(soil, sky, smoothstep(-0.02, 0.02, n.y)), 1.0);
        }`,
    }),
  );
  scene.add(ball);
  const maker = new PMREMGenerator(gl);
  const { texture } = maker.fromScene(scene, 0, 0.1, 100, { size: 256 });
  maker.dispose();
  ball.geometry.dispose();
  ball.material.dispose();
  return texture;
}
