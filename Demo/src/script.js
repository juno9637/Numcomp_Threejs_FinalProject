import * as THREE from 'three'
import GUI from 'lil-gui'

const gui = new GUI({ width: 340 })
const debugObject = {}

/**
 * Settings
 */

const url = new URLSearchParams(window.location.search) //Because switching mode reloads the page and all variables
const mode = url.get('mode') ?? 'standard'
const depth = { mode }

const zFightingParams =
    {
        distance: Number(url.get('distance') ?? 2),
        gap: Number(url.get('gap') ?? -2),
        near: Number(url.get('near') ?? -1),
        far: Number(url.get('far') ?? 1000)
    }

/**
 * GUI
 */
const updateDrawDistance = () => {
    camera.near = 10 ** zFightingParams.near
    camera.far = zFightingParams.far
    camera.updateProjectionMatrix()
}

gui.add(zFightingParams, 'distance', 0, 2.85, 0.01).name('distance 10^x')
gui.add(zFightingParams, 'gap', -5, -1, 0.01).name('gap 10^x')
gui.add(zFightingParams, 'near', -3, 1, 0.01).name('near plane 10^x').onChange(updateDrawDistance)
gui.add(zFightingParams, 'far', 90, 1000, 1).name('far plane m').onChange(updateDrawDistance)

//AI code to handle the library stuff
const modeController = gui.add(depth, 'mode', ['standard', 'log', 'reversed']).name('rendering mode').onChange(m => {
    if (typeof renderer.setDepthMode === 'function')
    {
        depth.mode = renderer.setDepthMode(m)   // gives back 'standard' if reversed isn't supported
        modeController.updateDisplay()
    }
    else
    {
        // Stock three.js: the mode is fixed when the renderer is created, so reload
        // AI code: save the mode and all four sliders in the address, using the same keys zFightingParams reads on load
        window.location.search = new URLSearchParams({ mode: m, ...zFightingParams }).toString()
    }
})

/**
 * Objects and Spawning and Such
 */

// Canvas
const canvas = document.querySelector('canvas.webgl')

// Scene
const scene = new THREE.Scene()

// Geometry
const planeGeometry = new THREE.PlaneGeometry()


// Material
const plane_red = new THREE.MeshPhongMaterial({
    color: 0xCD43F0,
    flatShading: true,
});
const plane_blue = new THREE.MeshPhongMaterial({
    color: 0x43EBF0,
    flatShading: true,
});

// Mesh
const planeOne = new THREE.Mesh(planeGeometry, plane_red)
scene.add(planeOne)

const planeTwo = new THREE.Mesh(planeGeometry, plane_blue)
scene.add(planeTwo)

planeTwo.renderOrder = 0
planeOne.renderOrder = 1

// Lights
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5)
scene.add(ambientLight)

const directionalLight = new THREE.DirectionalLight(0xffffff, 2)
directionalLight.position.set(2, 3, 1)
scene.add(directionalLight)

/**
 * Window Size
 */
const sizes = {
    width: window.innerWidth,
    height: window.innerHeight
}

window.addEventListener('resize', () =>
{
    // Update sizes
    sizes.width = window.innerWidth
    sizes.height = window.innerHeight

    // Update camera
    camera.aspect = sizes.width / sizes.height
    camera.updateProjectionMatrix()

    // Update renderer
    renderer.setSize(sizes.width, sizes.height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
})

/**
 * Camera
 */
// Base camera
const camera = new THREE.PerspectiveCamera(75, sizes.width / sizes.height, 10 ** zFightingParams.near, zFightingParams.far)
camera.position.set(0, 1, 0)
scene.add(camera)

//Grid Visualizer
const grid = new THREE.GridHelper(2000, 200, 0x444444, 0x2a2a2a)
scene.add(grid)

/**
 * Renderer
 */
const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    // AI code: stock three.js can't switch modes later, so start in the mode from the address
    logarithmicDepthBuffer: depth.mode === 'log',
    reversedDepthBuffer: depth.mode === 'reversed'
})
renderer.setSize(sizes.width, sizes.height)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

// AI code: if the depth-mode patch is installed, apply the mode from the address and say which version is running
const patched = typeof renderer.setDepthMode === 'function'
if (patched)
{
    depth.mode = renderer.setDepthMode(depth.mode)   // gives back 'standard' if reversed isn't supported
    modeController.updateDisplay()
}
modeController.name(patched ? 'rendering mode (live)' : 'rendering mode (reloads)')
console.log(patched ? 'three.js depth-mode patch is active' : 'Stock three.js: run patch-three-depth-mode.mjs, then npx vite --force')

/**
 * Tick
 */
const clock = new THREE.Clock()

const tick = () =>
{
    const t = clock.getElapsedTime()

    const distance = 10 ** zFightingParams.distance
    const gap = 10 ** zFightingParams.gap

    //planeTwoOffset
    planeOne.position.z = -distance
    planeTwo.position.z = -distance + gap


    for (const plane of [planeOne, planeTwo])
    {
        plane.scale.setScalar(0.9 * distance)
        plane.rotation.y =  Math.sin(t * 0.4)
    }

    // Render
    renderer.render(scene, camera)

    // Call tick again on the next frame
    window.requestAnimationFrame(tick)
}

tick()