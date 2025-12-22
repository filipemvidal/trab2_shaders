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
	const sunLight = new THREE.DirectionalLight(0xFFD36A, 1.25);
	sunLight.position.set(50, 30, 30);
	sunLight.castShadow = true;
	sunLight.shadow.camera.near = 1;
	sunLight.shadow.camera.far = 200;
	sunLight.shadow.camera.left = -80;
	sunLight.shadow.camera.right = 80;
	sunLight.shadow.camera.top = 80;
	sunLight.shadow.camera.bottom = -80;
	// sunLight.shadow.bias = -0.0003;
	// sunLight.shadow.normalBias = 0.4;
	scene.add(sunLight);
	// scene.add(new THREE.CameraHelper(sunLight.shadow.camera));

	// depthMaterial = new THREE.MeshDepthMaterial();
	// depthMaterial.depthPacking = THREE.RGBADepthPacking;
	// depthMaterial.blending = THREE.NoBlending;

	const loader = new THREE.TextureLoader();
	const foamTexture = loader.load("assets/foam.png");
	foamTexture.wrapS = foamTexture.wrapT = THREE.RepeatWrapping;

	// Water surface
	const waterMaterial = new THREE.ShaderMaterial(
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
						time: { value: 0 },
						sceneDepth: { value: null },
						sceneColor: { value: null },
						waterColor: { value: new THREE.Color(0x2EC4BD) },
						resolution: { value: new THREE.Vector2(window.innerWidth * pixelRatio, window.innerHeight * pixelRatio) },
						cameraNear: { value: camera.near },
						cameraFar: { value: camera.far },
						shadowStrength: { value: 0.65 },

						// Foam controls
						foamColor: { value: new THREE.Color(0xffffff) },
						foamDistance: { value: 0.45 },
						foamBias: { value: 0.22 },
						foamTileScale: { value: 3.0 },
						foamScroll: { value: 0.15 },
						foamMask: { value: foamTexture },

						// Blending controls
						blend: { value: 0.05 },
						fresnelStrength: { value: 0.4 },
						refractionStrength: { value: 0.004 },

						// Wave controls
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
	waterMaterial.transparent = true;
	const planeGeometry = new THREE.PlaneGeometry(80, 80, 256, 256);
	water = new THREE.Mesh(planeGeometry, waterMaterial);
	water.rotation.set(-Math.PI / 2, 0, 0);
	water.receiveShadow = true;
	scene.add(water);

	// Floor
	// const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.0 });
	const texture = new THREE.TextureLoader().load("assets/sand.jpg");
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;

	const floorMaterial = new THREE.ShaderMaterial({
		defines:
		{
			USE_SHADOWMAP: ''
		},
		uniforms: THREE.UniformsUtils.merge(
			[
				THREE.UniformsLib["common"],
				THREE.UniformsLib["lights"],
				{
					myTexture: { value: texture },
					tileScale: { value: 0.2 }, // controla o tamanho do “tile” no mundo
				}
			]),
		vertexShader: await (await fetch("floorVert.glsl")).text(),
		fragmentShader: await (await fetch("floorFrag.glsl")).text(),
		lights: true
	});

	const floor = new THREE.Mesh(planeGeometry, floorMaterial);
	floor.receiveShadow = true;
	floor.rotation.set(-Math.PI / 2, 0, 0);
	floor.position.y = -10.0;
	scene.add(floor);

	// Island
	// const islandMaterial = new THREE.MeshStandardMaterial({ color: 0xe0c27c, roughness: 0.9, metalness: 0.0 });;
	// const island = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), islandMaterial);
	// island.scale.set(1.5, 2, 1.5);
	// island.castShadow = true;
	// island.receiveShadow = true;
	// island.position.y = -15.0;
	// scene.add(island);

	const gltfLoader = new GLTFLoader();
	const gltfIsland = await gltfLoader.loadAsync("assets/island.glb");
	const Island = gltfIsland.scene;
	Island.position.set(-7, 1, -7);
	Island.scale.setScalar(0.02);
	Island.traverse((child) => {
		if (child.isMesh) {
			child.castShadow = child.receiveShadow = true;
		}
	});
	scene.add(Island);

	// Ship
	const gltfShip = await gltfLoader.loadAsync("assets/pirate_ship.glb");
	const Ship = gltfShip.scene;
	Ship.position.set(20, -1, 0);
	Ship.scale.set(10.0, 10.0, 10.0);
	Ship.rotation.set(0, Math.PI + Math.PI / 5, 0);
	Ship.traverse((child) => {
		if (child.isMesh) {
			child.castShadow = child.receiveShadow = true;
		}
	});
	scene.add(Ship);

	// Fishes
	const gltfFish = await gltfLoader.loadAsync("assets/fish.glb");
	const fishTemplate = gltfFish.scene;
	const fishGroup = new THREE.Group();

	const processFish = (mesh) => {
		mesh.traverse((child) => {
			if (child.isMesh) {
				child.castShadow = child.receiveShadow = true;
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
			THREE.MathUtils.randFloat(-9, -4),
			THREE.MathUtils.randFloatSpread(75)
		);
		instance.rotation.y = THREE.MathUtils.randFloat(-Math.PI, Math.PI);
		return instance;
	};

	const fishCount = 15;
	for (let i = 0; i < fishCount; i++) {
		fishGroup.add(createFishInstance());
	}

	scene.add(fishGroup);

	renderer = new THREE.WebGLRenderer({ antialias: true });
	renderer.setClearColor(0xffffff, 1);
	renderer.setPixelRatio(window.devicePixelRatio);
	renderer.setSize(window.innerWidth, window.innerHeight);
	renderer.setAnimationLoop(animate);
	renderer.shadowMap.enabled = true;

	// Scene color prepass target for blend/refraction
	renderTarget = new THREE.WebGLRenderTarget(
		window.innerWidth,
		window.innerHeight,
		{
			depthTexture: new THREE.DepthTexture(),
			depthBuffer: true
		}
	);

	document.body.appendChild(renderer.domElement);
	controls = new OrbitControls(camera, renderer.domElement);
	controls.maxPolarAngle = Infinity;

	window.addEventListener("resize", onWindowResize);
}

function onWindowResize() {
	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize(window.innerWidth, window.innerHeight);

	// Update render target and shader resolution for prepass sampling
	const pr = window.devicePixelRatio;
	renderTarget.setSize(window.innerWidth * pr, window.innerHeight * pr);
	water.material.uniforms.resolution.value.set(window.innerWidth * pr, window.innerHeight * pr);
}


function animate() {
	var time = clock.getElapsedTime();
	water.material.uniforms.time.value = time;

	// Color prepass without water for blending/refraction
	water.visible = false;
	renderer.setRenderTarget(renderTarget);
	renderer.render(scene, camera);
	renderer.setRenderTarget(null);
	water.visible = true;
	water.material.uniforms.sceneColor.value = renderTarget.texture;
	water.material.uniforms.sceneDepth.value = renderTarget.depthTexture;

	controls.update();
	renderer.render(scene, camera);
}
