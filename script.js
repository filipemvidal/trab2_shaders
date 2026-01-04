import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Variáveis globais da cena
var camera, scene, renderer, controls, clock, water, renderTarget, depthMaterial;

init();

async function init() {
	const vert = await (await fetch("vert.glsl")).text();
	const frag = await (await fetch("frag.glsl")).text();
	const pixelRatio = window.devicePixelRatio;

	clock = new THREE.Clock();

	// Configuração da câmera e iluminação
	camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 300);
	camera.position.set(20, 20, 20);
	scene = new THREE.Scene();
	scene.add(camera);
	// Luz ambiente para iluminação geral
	scene.add(new THREE.AmbientLight(0xaaaaaa));
	// Luz direcional (sol) com sombras
	const sunLight = new THREE.DirectionalLight(0xFFD36A, 1.25);
	sunLight.position.set(50, 30, 30);
	sunLight.castShadow = true;
	// Configuração da câmera de sombras
	sunLight.shadow.camera.near = 1;
	sunLight.shadow.camera.far = 200;
	sunLight.shadow.camera.left = -80;
	sunLight.shadow.camera.right = 80;
	sunLight.shadow.camera.top = 80;
	sunLight.shadow.camera.bottom = -80;
	scene.add(sunLight);

	// Carrega textura de espuma (foam) para efeito na água
	const loader = new THREE.TextureLoader();
	const foamTexture = loader.load("assets/foam.png");
	foamTexture.wrapS = foamTexture.wrapT = THREE.RepeatWrapping;

	// Criação da superfície da água com shader material customizado
	const waterMaterial = new THREE.ShaderMaterial(
		{
			defines:
			{
				USE_SHADOWMAP: ''
			},
			uniforms: THREE.UniformsUtils.merge(
				[
					// Uniforms padrão do Three.js (common e lights)
					THREE.UniformsLib["common"],
					THREE.UniformsLib["lights"],
					{
						// Uniforms customizados para o shader da água
						time: { value: 0 },
						sceneDepth: { value: null },
						sceneColor: { value: null },
						waterColor: { value: new THREE.Color(0x2EC4BD) },
						resolution: { value: new THREE.Vector2(window.innerWidth * pixelRatio, window.innerHeight * pixelRatio) },
						cameraNear: { value: camera.near },
						cameraFar: { value: camera.far },
						shadowStrength: { value: 0.65 },

						// Controles da espuma
						foamColor: { value: new THREE.Color(0xffffff) },
						foamDistance: { value: 0.45 },
						foamBias: { value: 0.22 },
						foamTileScale: { value: 3.0 },
						foamScroll: { value: 0.15 },
						foamMask: { value: foamTexture },

						// Controles de mistura e refração
						blend: { value: 0.05 },
						fresnelStrength: { value: 0.4 },
						refractionStrength: { value: 0.004 },

						// Controles das ondas
						u_pointsize: { value: 1.0 },
						// Onda 1
						u_noise_freq_1: { value: 1.8 },
						u_noise_amp_1: { value: 0.4 },
						u_spd_modifier_1: { value: 2.0 },
						// Onda 2
						u_noise_freq_2: { value: 1.2 },
						u_noise_amp_2: { value: 0.7 },
						u_spd_modifier_2: { value: 1.5 },

						// Propriedades do material (difuso, especular, brilho)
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
	// Geometria plana 80x80 com alta subdivisão (256x256) para ondas suaves
	const planeGeometry = new THREE.PlaneGeometry(80, 80, 256, 256);
	water = new THREE.Mesh(planeGeometry, waterMaterial);
	// Rotaciona para ficar horizontal (plano XZ)
	water.rotation.set(-Math.PI / 2, 0, 0);
	water.receiveShadow = true;
	scene.add(water);

	// Chão submarino (fundo do oceano)
	const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xffebbd, roughness: 1.0, metalness: 0.0 });
	const floorGeometry = new THREE.PlaneGeometry(80, 80, 1, 1);
	const floor = new THREE.Mesh(floorGeometry, floorMaterial);
	floor.receiveShadow = true;
	floor.rotation.set(-Math.PI / 2, 0, 0);
	floor.position.y = -10.0;
	scene.add(floor);

	// Ilha (esfera destorcida emergindo da água)
	const island = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), floorMaterial);
	island.scale.set(1.5, 2, 1.5);
	island.castShadow = true;
	island.receiveShadow = true;
	island.position.y = -15.0;
	scene.add(island);
	
	// Palmeira sobre a ilha
	const gltfLoader = new GLTFLoader();
	const gltfPalm = await gltfLoader.loadAsync("assets/palm_tree.glb");
	const Palm = gltfPalm.scene;
	Palm.position.set(0, 8, 0);
	Palm.scale.setScalar(6.0);
	// Ativa sombras em todas as meshes do modelo
	Palm.traverse((child) => {
		if (child.isMesh) {
			child.castShadow = child.receiveShadow = true;
		}
	});
	scene.add(Palm);

	// Baú de tesouro sobre a ilha
	const gltfChest = await gltfLoader.loadAsync("assets/treasure_chest.glb");
	const Chest = gltfChest.scene;
	Chest.position.set(2, 4.0, 2);
	Chest.scale.setScalar(0.03);
	Chest.rotation.set(0, Math.PI / 4, 0);
	Chest.traverse((child) => {
		if (child.isMesh) {
			child.castShadow = child.receiveShadow = true;
		}
	});
	scene.add(Chest);
	
	// Navio pirata flutuando na superfície
	const gltfShip = await gltfLoader.loadAsync("assets/pirate_ship.glb");
	const Ship = gltfShip.scene;
	Ship.position.set(20, -1, 0);
	Ship.scale.setScalar(15.0);
	Ship.rotation.set(0, Math.PI + Math.PI / 5, 0);
	Ship.traverse((child) => {
		if (child.isMesh) {
			child.castShadow = child.receiveShadow = true;
		}
	});
	scene.add(Ship);

	// Sistema de peixes nadando abaixo da superfície
	const gltfFish = await gltfLoader.loadAsync("assets/fish.glb");
	const fishTemplate = gltfFish.scene;
	const fishGroup = new THREE.Group();

	// Função auxiliar para processar sombras dos peixes
	const processFish = (mesh) => {
		mesh.traverse((child) => {
			if (child.isMesh) {
				child.castShadow = child.receiveShadow = true;
			}
		});
		return mesh;
	};

	// Cria uma instância de peixe com posição, escala e rotação aleatórias
	const createFishInstance = () => {
		const instance = fishTemplate.clone(true);
		processFish(instance);
		// Escala aleatória para variedade
		instance.scale.setScalar(THREE.MathUtils.randFloat(6, 11));
		// Posiciona em locais aleatórios abaixo da superfície
		instance.position.set(
			THREE.MathUtils.randFloatSpread(75),
			THREE.MathUtils.randFloat(-9, -4),
			THREE.MathUtils.randFloatSpread(75)
		);
		instance.rotation.y = THREE.MathUtils.randFloat(-Math.PI, Math.PI);
		return instance;
	};

	// Cria 15 peixes espalhados pela cena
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

	// Render target para captura de profundidade e cor da cena (usado para refração/mistura)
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

	// Atualiza o render target e a resolução no shader para manter qualidade
	const pr = window.devicePixelRatio;
	renderTarget.setSize(window.innerWidth * pr, window.innerHeight * pr);
	water.material.uniforms.resolution.value.set(window.innerWidth * pr, window.innerHeight * pr);
}

function animate() {
	var time = clock.getElapsedTime();
	// Atualiza o tempo no shader para animação das ondas
	water.material.uniforms.time.value = time;

	// Pre-pass: renderiza a cena SEM a água para capturar cor e profundidade
	// Isso é usado para efeitos de refração e mistura de cores
	water.visible = false;
	renderer.setRenderTarget(renderTarget);
	renderer.render(scene, camera);
	renderer.setRenderTarget(null);
	water.visible = true;
	// Passa as texturas capturadas para o shader da água
	water.material.uniforms.sceneColor.value = renderTarget.texture;
	water.material.uniforms.sceneDepth.value = renderTarget.depthTexture;

	controls.update();
	// Renderiza a cena completa (com água)
	renderer.render(scene, camera);
}
