import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'

export type GameStatus = 'playing' | 'won' | 'fell'

export interface GameCallbacks {
  onStatusChange: (status: GameStatus) => void
  onTimeUpdate: (seconds: number) => void
  onOrbsUpdate: (collected: number, total: number) => void
}

const PLATFORM_RADIUS = 14
const FALL_Y = -12
const BALL_RADIUS = 0.45

export class OrbitDrifterGame {
  private canvas: HTMLCanvasElement
  private callbacks: GameCallbacks
  private renderer!: THREE.WebGLRenderer
  private scene!: THREE.Scene
  private camera!: THREE.PerspectiveCamera
  private world!: RAPIER.World
  private ballBody!: RAPIER.RigidBody
  private ballMesh!: THREE.Mesh
  private orbs: { mesh: THREE.Mesh; collected: boolean }[] = []
  private keys = new Set<string>()
  private frameId = 0
  private clock = new THREE.Clock()
  private elapsed = 0
  private status: GameStatus = 'playing'
  private resizeObserver: ResizeObserver

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks) {
    this.canvas = canvas
    this.callbacks = callbacks
    this.resizeObserver = new ResizeObserver(() => this.handleResize())
  }

  async init() {
    await RAPIER.init()
    this.setupThree()
    this.setupPhysics()
    this.setupLevel()
    this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas)
    window.addEventListener('keydown', this.handleKeyDown)
    window.addEventListener('keyup', this.handleKeyUp)
    this.loop()
  }

  private setupThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#090816')
    this.scene.fog = new THREE.FogExp2('#090816', 0.02)

    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200)
    this.camera.position.set(0, 14, 16)
    this.camera.lookAt(0, 0, 0)

    const hemi = new THREE.HemisphereLight('#8fb4ff', '#1a0d2e', 0.6)
    this.scene.add(hemi)

    const sun = new THREE.DirectionalLight('#ffe9c2', 1.4)
    sun.position.set(10, 20, 8)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.camera.left = -20
    sun.shadow.camera.right = 20
    sun.shadow.camera.top = 20
    sun.shadow.camera.bottom = -20
    this.scene.add(sun)

    this.handleResize()
  }

  private setupPhysics() {
    this.world = new RAPIER.World({ x: 0, y: -18, z: 0 })
  }

  private setupLevel() {
    // Platform
    const platformGeo = new THREE.CylinderGeometry(PLATFORM_RADIUS, PLATFORM_RADIUS, 1, 64)
    const platformMat = new THREE.MeshStandardMaterial({ color: '#241b4d', roughness: 0.6, metalness: 0.2 })
    const platformMesh = new THREE.Mesh(platformGeo, platformMat)
    platformMesh.position.y = -0.5
    platformMesh.receiveShadow = true
    this.scene.add(platformMesh)

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(PLATFORM_RADIUS, 0.08, 16, 100),
      new THREE.MeshStandardMaterial({ color: '#7dd3fc', emissive: '#38bdf8', emissiveIntensity: 0.8 }),
    )
    ring.rotation.x = Math.PI / 2
    ring.position.y = 0.01
    this.scene.add(ring)

    const platformBody = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0))
    this.world.createCollider(RAPIER.ColliderDesc.cylinder(0.5, PLATFORM_RADIUS).setFriction(0.9), platformBody)

    // Ball
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 32, 32)
    const ballMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.3, metalness: 0.4, emissive: '#f97316', emissiveIntensity: 0.15 })
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat)
    this.ballMesh.castShadow = true
    this.scene.add(this.ballMesh)

    this.ballBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 3, 6).setLinearDamping(0.15).setAngularDamping(0.3),
    )
    this.world.createCollider(RAPIER.ColliderDesc.ball(BALL_RADIUS).setRestitution(0.2).setFriction(0.7), this.ballBody)

    // Orbs
    const orbPositions: [number, number][] = [
      [6, 0], [-6, 0], [0, 8], [0, -8], [8, 8], [-8, -8], [-8, 8], [8, -8],
    ]
    const orbGeo = new THREE.OctahedronGeometry(0.4, 0)
    const orbMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#facc15', emissiveIntensity: 0.6 })
    for (const [x, z] of orbPositions) {
      const mesh = new THREE.Mesh(orbGeo, orbMat.clone())
      mesh.position.set(x, 1, z)
      mesh.castShadow = true
      this.scene.add(mesh)
      this.orbs.push({ mesh, collected: false })
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => this.keys.add(e.key.toLowerCase())
  private handleKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase())

  private handleResize() {
    const parent = this.canvas.parentElement
    const width = parent?.clientWidth ?? window.innerWidth
    const height = parent?.clientHeight ?? window.innerHeight
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private applyInput() {
    if (this.status !== 'playing') return
    const force = 22
    let x = 0
    let z = 0
    if (this.keys.has('arrowup') || this.keys.has('w')) z -= 1
    if (this.keys.has('arrowdown') || this.keys.has('s')) z += 1
    if (this.keys.has('arrowleft') || this.keys.has('a')) x -= 1
    if (this.keys.has('arrowright') || this.keys.has('d')) x += 1
    if (x !== 0 || z !== 0) {
      const len = Math.hypot(x, z)
      this.ballBody.applyImpulse({ x: (x / len) * force * 0.016, y: 0, z: (z / len) * force * 0.016 }, true)
    }
  }

  private checkOrbs() {
    const pos = this.ballBody.translation()
    let collectedCount = 0
    for (const orb of this.orbs) {
      if (orb.collected) {
        collectedCount++
        continue
      }
      const dx = orb.mesh.position.x - pos.x
      const dz = orb.mesh.position.z - pos.z
      if (Math.hypot(dx, dz) < 0.9) {
        orb.collected = true
        orb.mesh.visible = false
        collectedCount++
      } else {
        orb.mesh.rotation.y += 0.03
        orb.mesh.position.y = 1 + Math.sin(this.elapsed * 2 + orb.mesh.position.x) * 0.15
      }
    }
    this.callbacks.onOrbsUpdate(collectedCount, this.orbs.length)
    if (collectedCount === this.orbs.length && this.status === 'playing') {
      this.status = 'won'
      this.callbacks.onStatusChange('won')
    }
  }

  private checkFall() {
    if (this.status !== 'playing') return
    const pos = this.ballBody.translation()
    if (pos.y < FALL_Y) {
      this.status = 'fell'
      this.callbacks.onStatusChange('fell')
    }
  }

  reset() {
    this.status = 'playing'
    this.elapsed = 0
    this.ballBody.setTranslation({ x: 0, y: 3, z: 6 }, true)
    this.ballBody.setLinvel({ x: 0, y: 0, z: 0 }, true)
    this.ballBody.setAngvel({ x: 0, y: 0, z: 0 }, true)
    for (const orb of this.orbs) {
      orb.collected = false
      orb.mesh.visible = true
    }
    this.callbacks.onStatusChange('playing')
    this.callbacks.onOrbsUpdate(0, this.orbs.length)
  }

  private loop = () => {
    this.frameId = requestAnimationFrame(this.loop)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.elapsed += dt

    this.applyInput()
    this.world.step()

    const pos = this.ballBody.translation()
    const rot = this.ballBody.rotation()
    this.ballMesh.position.set(pos.x, pos.y, pos.z)
    this.ballMesh.quaternion.set(rot.x, rot.y, rot.z, rot.w)

    this.camera.position.set(pos.x, pos.y + 10, pos.z + 12)
    this.camera.lookAt(pos.x, pos.y, pos.z)

    this.checkOrbs()
    this.checkFall()
    this.callbacks.onTimeUpdate(this.elapsed)

    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    cancelAnimationFrame(this.frameId)
    this.resizeObserver.disconnect()
    window.removeEventListener('keydown', this.handleKeyDown)
    window.removeEventListener('keyup', this.handleKeyUp)
    this.renderer.dispose()
  }
}
