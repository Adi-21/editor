import * as THREE from 'three'

/** The air at one moment: which sky is overhead, where the sun stands in it and how much of it shows. */
export type Air = {
  /** 0 day, 1 dusk, 2 night, and anything between. */
  hour: number
  /** Unit vector towards the sun. */
  towards: THREE.Vector3
  /** 0 hides the sky, 1 shows it. */
  fade: number
}

const DOME = 900
/** How much of a full panorama the sky pictures keep: from straight up to just under the horizon. */
const KEPT = 0.5625

/**
 * Three photographed skies. `sun` is where the sun or moon sits across the picture, `dim`
 * brings a long exposure back down to what the eye sees, `haze` is the colour at the
 * horizon that the ground fades into, and `power` is how strongly the sky lights the scene.
 */
const SKIES = [
  { name: 'day', sun: 0.601, dim: [1, 1, 1], haze: '#A3A9B8', power: 1.25 },
  { name: 'dusk', sun: 0.6, dim: [1, 0.97, 0.94], haze: '#A89E96', power: 0.9 },
  { name: 'night', sun: 0.599, dim: [0.2, 0.25, 0.4], haze: '#243153', power: 0.3 },
] as const

/** Repeatable scatter, so the planting is the same on every visit. */
export function scatter(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A photographed sky that rides with the camera, and the light it throws on the scene. */
export class Sky {
  readonly group = new THREE.Group()
  /** Settles once the sky pictures are in. */
  readonly ready: Promise<void>
  private dome: THREE.ShaderMaterial
  private pictures: THREE.Texture[] = []
  private lighting: (THREE.Texture | null)[] = [null, null, null]

  /**
   * `radius` must be past everything in the scene, or the sky covers what lies beyond it.
   * With a `mist`, the scene's fog colour, the sky sinks into it at the horizon.
   */
  constructor(renderer: THREE.WebGLRenderer, radius = DOME, mist?: THREE.ColorRepresentation) {
    const loader = new THREE.TextureLoader()
    const pmrem = new THREE.PMREMGenerator(renderer)
    const loads: Promise<unknown>[] = []
    SKIES.forEach((sky, index) => {
      loads.push(
        new Promise<void>((done) => {
          const picture = loader.load(
            `/sky/${sky.name}.webp`,
            () => done(),
            undefined,
            () => done(),
          )
          picture.colorSpace = THREE.SRGBColorSpace
          picture.wrapS = THREE.RepeatWrapping
          picture.minFilter = THREE.LinearFilter
          picture.generateMipmaps = false
          this.pictures.push(picture)
        }),
        loader
          .loadAsync(`/sky/${sky.name}-env.webp`)
          .then((small) => {
            small.colorSpace = THREE.SRGBColorSpace
            small.mapping = THREE.EquirectangularReflectionMapping
            this.lighting[index] = pmrem.fromEquirectangular(small).texture
            small.dispose()
          })
          .catch(() => null),
      )
    })
    this.ready = Promise.all(loads).then(() => pmrem.dispose())

    this.dome = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        from: { value: this.pictures[0] },
        to: { value: this.pictures[1] },
        fromDim: { value: new THREE.Vector3(1, 1, 1) },
        toDim: { value: new THREE.Vector3(1, 1, 1) },
        blend: { value: 0 },
        turn: { value: 0 },
        opacity: { value: 0 },
        mist: { value: new THREE.Color(mist) },
        misty: { value: mist === undefined ? 0 : 1 },
      },
      vertexShader: `
        varying vec3 vAim;
        void main() {
          vAim = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D from;
        uniform sampler2D to;
        uniform vec3 fromDim;
        uniform vec3 toDim;
        uniform float blend;
        uniform float turn;
        uniform float opacity;
        uniform vec3 mist;
        uniform float misty;
        varying vec3 vAim;
        void main() {
          vec3 aim = normalize(vAim);
          float down = acos(clamp(aim.y, -1.0, 1.0)) / 3.14159265;
          vec2 at = vec2(
            atan(aim.z, aim.x) / 6.2831853 + 0.5 + turn,
            1.0 - min(down, ${(KEPT - 0.002).toFixed(4)}) / ${KEPT.toFixed(4)}
          );
          vec3 colour = mix(texture2D(from, at).rgb * fromDim, texture2D(to, at).rgb * toDim, blend);
          vec3 air = mist;
          #ifdef TONE_MAPPING
            air = toneMapping(air);
          #endif
          colour = mix(colour, air, misty * (1.0 - smoothstep(-0.03, 0.14, aim.y)));
          gl_FragColor = vec4(colour, opacity);
          #include <colorspace_fragment>
        }`,
    })
    const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), this.dome)
    dome.renderOrder = -10
    dome.frustumCulled = false
    this.group.add(dome)
  }

  private between(hour: number) {
    const first = Math.min(Math.floor(hour), SKIES.length - 2)
    return { first, blend: THREE.MathUtils.clamp(hour - first, 0, 1) }
  }

  /** The colour of the far distance at this hour, for the fog. */
  haze(hour: number, into: THREE.Color) {
    const { first, blend } = this.between(hour)
    return into.set(SKIES[first]!.haze).lerp(new THREE.Color(SKIES[first + 1]!.haze), blend)
  }

  /** Sets the sky as the scene's surroundings, so glass, paint and water mirror it. */
  light(scene: THREE.Scene, hour: number, fade: number) {
    const { first, blend } = this.between(hour)
    const nearest = blend < 0.5 ? first : first + 1
    scene.environment = this.lighting[nearest] ?? null
    scene.environmentIntensity =
      fade * THREE.MathUtils.lerp(SKIES[first]!.power, SKIES[first + 1]!.power, blend)
  }

  update(air: Air, camera: THREE.Camera) {
    this.group.visible = air.fade > 0.004
    if (!this.group.visible) return
    this.group.position.copy(camera.position)
    const { first, blend } = this.between(air.hour)
    const { uniforms } = this.dome
    uniforms.from!.value = this.pictures[first]
    uniforms.to!.value = this.pictures[first + 1]
    uniforms.fromDim!.value.fromArray(SKIES[first]!.dim)
    uniforms.toDim!.value.fromArray(SKIES[first + 1]!.dim)
    uniforms.blend!.value = blend
    // Turned so the sun in the picture stands where the scene's own sun does.
    const across = THREE.MathUtils.lerp(SKIES[first]!.sun, SKIES[first + 1]!.sun, blend)
    uniforms.turn!.value = across - 0.5 - Math.atan2(air.towards.z, air.towards.x) / (Math.PI * 2)
    uniforms.opacity!.value = air.fade
  }

  dispose() {
    for (const picture of this.pictures) picture.dispose()
    for (const map of this.lighting) map?.dispose()
  }
}
