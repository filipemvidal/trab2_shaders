// https://fire-face.com/water/
// https://codesandbox.io/p/sandbox/funny-lake-7rkse

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

var camera, scene, renderer, controls, clock, water, renderTarget, depthMaterial;

init();

async function init() {
	const vert = await (await fetch("vert.glsl")).text();
	const frag = await (await fetch("frag.glsl")).text();
	const pixelRatio = window.devicePixelRatio;

	clock = new THREE.Clock();

	// Camera and ligths
	camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 300);
	camera.position.set(20, 20, 20);
	scene = new THREE.Scene();
	scene.add(camera);
	scene.add(new THREE.AmbientLight(0x555555));
	const sunLight = new THREE.DirectionalLight(0xffffff, 1.25);
	sunLight.position.set(50, 30, 30);
	sunLight.castShadow = true;
	sunLight.shadow.mapSize.set(2048, 2048);
	sunLight.shadow.radius = 4;
	// sunLight.shadow.bias = -0.0001;
	sunLight.shadow.camera.near = 1;
	sunLight.shadow.camera.far = 200;
	sunLight.shadow.camera.left = -80;
	sunLight.shadow.camera.right = 80;
	sunLight.shadow.camera.top = 80;
	sunLight.shadow.camera.bottom = -80;
	scene.add(sunLight);
	// scene.add(new THREE.CameraHelper(sunLight.shadow.camera));

	depthMaterial = new THREE.MeshDepthMaterial();
	depthMaterial.depthPacking = THREE.RGBADepthPacking;
	depthMaterial.blending = THREE.NoBlending;

	const loader = new THREE.TextureLoader();
	const dudvMap = loader.load("assets/foam.png");
	dudvMap.wrapS = dudvMap.wrapT = THREE.RepeatWrapping;

	// Water surface
	const geometry = new THREE.PlaneGeometry(80, 80, 256, 256);
	const material = new THREE.ShaderMaterial(
		{
			defines:
			{
				USE_SHADOWMAP: ''
			},
			uniforms: THREE.UniformsUtils.merge(
				[
					THREE.UniformsLib["common"],
					THREE.UniformsLib["lights"],
					{
						biasMultiplier: { value: 1 },
						tDepth: { value: null },
						waterColor: { value: new THREE.Color(14/255,153/255, 204/255) },
						foamColor: { value: new THREE.Color(0xeeeeee) },
						threshold: { value: 0.5 },
						time: { value: 0 },
						tDudv: { value: dudvMap },
						resolution: { value: new THREE.Vector2(window.innerWidth * pixelRatio, window.innerHeight * pixelRatio) },
						cameraNear: { value: camera.near },
						cameraFar: { value: camera.far },
						shadowStrength: { value: 0.65 },

						u_pointsize: { value: 1.0 },
						// wave 1
						u_noise_freq_1: { value: 1.8 },
						u_noise_amp_1: { value: 0.4 },
						u_spd_modifier_1: { value: 2.0 },
						// wave 2
						u_noise_freq_2: { value: 1.2 },
						u_noise_amp_2: { value: 0.7 },
						u_spd_modifier_2: { value: 1.5 },

				material:
						{
							value:
							{
								diffuseColor: new THREE.Vector3(0.75, 0.75, 0.75),
								specularColor: new THREE.Vector3(1, 1, 1),
								shininess: 32
							}
						}
					}
				]),
			vertexShader: vert,
			fragmentShader: frag,
			lights: true
		});
	material.transparent = true;
	water = new THREE.Mesh(geometry, material);
	water.rotation.set(-Math.PI / 2, 0, 0);
	water.receiveShadow = true;
	scene.add(water);

	// Floor
	const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xffdf99, roughness: 0.9, metalness: 0.0 });
	const floor = new THREE.Mesh(geometry, floorMaterial);
	floor.receiveShadow = true;
	floor.rotation.set(-Math.PI / 2, 0, 0);
	floor.position.y = -10.0;
	scene.add(floor);

	// Island
	const islandMaterial = floorMaterial.clone();
	islandMaterial.color.set(0xe0c27c);
	const island = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), islandMaterial);
	island.scale.set(1.5, 2, 1.5);
	island.castShadow = true;
	island.receiveShadow = true;
	island.position.y = -15.0;
	scene.add(island);

	// Ship
	const gltfLoader = new GLTFLoader();
	const gltf = await gltfLoader.loadAsync("assets/pirate_ship.glb");
	const Ship = gltf.scene;
	Ship.position.set(20, -1, 0);
	Ship.scale.set(10.0, 10.0, 10.0);
	Ship.rotation.set(0, Math.PI + Math.PI / 5, 0);
	Ship.traverse((child) => {
		if (child.isMesh) {
			child.castShadow = child.receiveShadow = true;
			if (child.material.map) {
				child.material.map.encoding = THREE.sRGBEncoding;
				child.material.map.needsUpdate = true;
			}
		}
	});
	scene.add(Ship);

	// Fish school
	const gltf2 = await gltfLoader.loadAsync("assets/fish.glb");
	const fishTemplate = gltf2.scene;
	const fishGroup = new THREE.Group();

	const processFish = (mesh) => {
		mesh.traverse((child) => {
			if (child.isMesh) {
				child.castShadow = true;
				if (child.material.map) {
					child.material.map.encoding = THREE.sRGBEncoding;
					child.material.map.needsUpdate = true;
				}
			}
		});
		return mesh;
	};

	const createFishInstance = () => {
		const instance = fishTemplate.clone(true);
		processFish(instance);
		instance.scale.setScalar(THREE.MathUtils.randFloat(6, 11));
		instance.position.set(
			THREE.MathUtils.randFloatSpread(75),
			THREE.MathUtils.randFloat(-8, -4),
			THREE.MathUtils.randFloatSpread(75)
		);
		instance.rotation.y = THREE.MathUtils.randFloat(-Math.PI, Math.PI);
		return instance;
	};

	// base fish near island
	const mainFish = processFish(fishTemplate.clone(true));
	mainFish.position.set(-15, -5, 10);
	mainFish.scale.set(10.0, 10.0, 10.0);
	mainFish.rotation.set(0, -Math.PI / 2, 0);
	fishGroup.add(mainFish);

	const extraFishCount = 15;
	for (let i = 0; i < extraFishCount; i++) {
		fishGroup.add(createFishInstance());
	}

	scene.add(fishGroup);

	renderer = new THREE.WebGLRenderer({ antialias: true });
	renderer.setClearColor(0xffffff, 1);
	renderer.setPixelRatio(window.devicePixelRatio);
	renderer.setSize(window.innerWidth, window.innerHeight);
	renderer.setAnimationLoop(animate);
	renderer.shadowMap.enabled = true;
	document.body.appendChild(renderer.domElement);

	renderTarget = new THREE.WebGLRenderTarget(window.innerWidth * renderer.getPixelRatio(), window.innerHeight * renderer.getPixelRatio());
	renderTarget.texture.minFilter = THREE.NearestFilter;
	renderTarget.texture.magFilter = THREE.NearestFilter;
	renderTarget.texture.generateMipmaps = false;
	renderTarget.stencilBuffer = false;
	water.material.uniforms.tDepth.value = renderTarget.texture;

	controls = new OrbitControls(camera, renderer.domElement);
	controls.maxPolarAngle = Infinity;

	window.addEventListener("resize", onWindowResize);
}

function onWindowResize() {
	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize(window.innerWidth, window.innerHeight);

	const pixelRatio = renderer.getPixelRatio();
	renderTarget.setSize(window.innerWidth * pixelRatio, window.innerHeight * pixelRatio);
	water.material.uniforms.resolution.value.set(window.innerWidth * pixelRatio, window.innerHeight * pixelRatio);
}


function animate() {
	water.visible = false; // para ignorar a profundidade da água no cálculo inicial
	scene.overrideMaterial = depthMaterial;
	renderer.setRenderTarget(renderTarget);
	renderer.render(scene, camera);
	renderer.setRenderTarget(null);
	scene.overrideMaterial = null;
	water.visible = true;

	var time = clock.getElapsedTime();
	water.material.uniforms.time.value = time;

	controls.update();
	renderer.render(scene, camera);
}
