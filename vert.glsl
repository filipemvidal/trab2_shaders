// Vertex shader da água - responsável pela geometria das ondas
#include <common>
#include <uv_pars_vertex>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>

// Varyings enviados para o fragment shader
varying vec2 vUv;
varying vec3 vWorldPos;

// Uniforms para controle das ondas
uniform float time;
uniform float u_pointsize;
uniform float u_noise_amp_1;    // Amplitude da primeira onda
uniform float u_noise_freq_1;   // Frequência da primeira onda
uniform float u_spd_modifier_1; // Velocidade da primeira onda
uniform float u_noise_amp_2;    // Amplitude da segunda onda
uniform float u_noise_freq_2;   // Frequência da segunda onda
uniform float u_spd_modifier_2; // Velocidade da segunda onda

// Função de randomização 2D para geração de ruído
float random (in vec2 st) {
    return fract(sin(dot(st.xy,
                        vec2(12.9898,78.233)))
                * 43758.5453123);
}

// Ruído 2D procedural (baseado em Morgan McGuire)
// Usado para criar padrão de ondas natural
float noise (in vec2 st) {
    vec2 i = floor(st);
    vec2 f = fract(st);

    // Quatro cantos de um tile 2D
    float a = random(i);
    float b = random(i + vec2(1.0, 0.0));
    float c = random(i + vec2(0.0, 1.0));
    float d = random(i + vec2(1.0, 1.0));

    // Interpolação suave usando curva cúbica de Hermite
    vec2 u = f*f*(3.0-2.0*f);

    // Mistura os valores dos 4 cantos
    return mix(a, b, u.x) +
            (c - a)* u.y * (1.0 - u.x) +
            (d - b) * u.x * u.y;
}

// Matriz de rotação 2D
mat2 rotate2d(float angle){
    return mat2(cos(angle),-sin(angle),
              sin(angle),cos(angle));
}

// Calcula altura das ondas em uma posição 2D
// Combina duas ondas com direções e frequências diferentes para realismo
float waveHeight(in vec2 p) {
    float h = 0.0;
    // Primeira onda
    h += noise(p * u_noise_freq_1 + time * u_spd_modifier_1) * u_noise_amp_1;
    // Segunda onda rotacionada 45° para criar padrão cruzado
    h += noise(rotate2d(PI / 4.0) * p.yx * u_noise_freq_2 - time * u_spd_modifier_2 * 0.6) * u_noise_amp_2;
    return h;
}

void main()
{
	// Includes padrão do Three.js para transformações
	#include <uv_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
    #include <begin_vertex>
    #include <morphtarget_vertex>
    #include <skinning_vertex>
    #include <displacementmap_vertex>

	vUv = uv;

	gl_PointSize = u_pointsize;
    vec3 displacedPosition = position;
    displacedPosition.z = waveHeight(displacedPosition.xy);

    // Desloca a posição Z usando a altura da onda calculada
    transformed.z = waveHeight(transformed.xy);

    // Recalcula as normais usando diferenças finitas no campo de altura
    // Isso garante que a iluminação responda corretamente às ondas
    const float normalEps = 0.05; // Pequeno deslocamento no espaço do plano
    float h0 = waveHeight(position.xy);
    float hx = waveHeight(position.xy + vec2(normalEps, 0.0));
    float hy = waveHeight(position.xy + vec2(0.0, normalEps));
    vec3 p0 = vec3(position.x, position.y, h0);
    vec3 px = vec3(position.x + normalEps, position.y, hx);
    vec3 py = vec3(position.x, position.y + normalEps, hy);
    vec3 v1 = px - p0;
    vec3 v2 = py - p0;
    // Produto vetorial para obter a normal
    objectNormal = normalize(cross(v1, v2));
    vNormal = normalize(normalMatrix * objectNormal);

    // Calcula posição no espaço mundial para o fragment shader
    vec4 worldPos = modelMatrix * vec4(transformed, 1.0);
    vWorldPos = worldPos.xyz;

	#include <project_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}
