import * as THREE from 'three'

let patched = false

/**
 * Gives a renderer a film curve that can be dialled in. At 0 colours come out exactly as
 * set, so the brand's flat colours stay true; at 1 highlights roll off the way a camera's do.
 */
export function filmGrade(renderer: THREE.WebGLRenderer) {
  if (!patched) {
    // The renderer's exposure carries the dial to the shader: 1 is off, 2 is the full curve.
    THREE.ShaderChunk.tonemapping_pars_fragment =
      THREE.ShaderChunk.tonemapping_pars_fragment.replace(
        'vec3 CustomToneMapping( vec3 color ) { return color; }',
        `vec3 CustomToneMapping( vec3 color ) {
          vec3 film = ACESFilmicToneMapping( color * ( 0.66 / toneMappingExposure ) );
          return mix( saturate( color ), film, toneMappingExposure - 1.0 );
        }`,
      )
    patched = true
  }
  renderer.toneMapping = THREE.CustomToneMapping
  return (amount: number) => {
    renderer.toneMappingExposure = 1 + amount
  }
}
