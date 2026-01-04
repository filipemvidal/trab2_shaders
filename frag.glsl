// Fragment shader da água - responsável pela cor, refração, espuma e sombras
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>

// Uniforms básicos
uniform vec3 waterColor;
uniform vec2 resolution;
uniform float cameraNear;
uniform float cameraFar;
uniform float shadowStrength;

// Uniforms para refração e mistura de cores
uniform float refractionStrength;
uniform float blend;
uniform float fresnelStrength;
uniform sampler2D sceneColor;  // Textura com a cor da cena (sem água)
uniform sampler2D sceneDepth;  // Textura de profundidade da cena

// Varyings vindos do vertex shader
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPos;

// Uniforms para o efeito de espuma
uniform float time;
uniform vec3 foamColor;
uniform float foamDistance;   // Distância de queda da espuma
uniform float foamBias;       // Bias para controlar "espessura" visual
uniform sampler2D foamMask;   // Textura procedural para dar padrão à espuma
uniform float foamTileScale;  // Escala de azulejo para a textura de espuma
uniform float foamScroll;     // Velocidade de deslocamento da textura de espuma

float getLinearDepth(float depth) {
    float z = depth * 2.0 - 1.0;
    return (2.0 * cameraNear * cameraFar) / (cameraFar + cameraNear - z * (cameraFar - cameraNear));
}

void main()
{
	// Calcula sombras
	float shadow = getShadowMask();
	shadow = smoothstep(0.3, 1.0, shadow);
	shadow = mix(1.0, shadow, shadowStrength);

	// Normaliza vetores para cálculos de iluminação
	vec3 N = normalize(vNormal);
	vec3 V = normalize(cameraPosition - vWorldPos);

	// Coordenadas UV na tela para amostragem das texturas da cena
	vec2 screenUV = gl_FragCoord.xy / resolution.xy;

	// Distorce as coordenadas UV usando a normal para simular refração
	vec2 refractUV = screenUV + N.xz * refractionStrength;
	refractUV = clamp(refractUV, 0.001, 0.999);

	// Amostra a cor de fundo (cena sem água) na posição refratada
	vec3 backgroundColor = texture(sceneColor, refractUV).rgb;

	// Calcula diferença de profundidade entre o chão e a superfície da água
	float sceneDepth = texture(sceneDepth, refractUV).r;
	float floorDepth = getLinearDepth(sceneDepth);
	float waterDepth = getLinearDepth(gl_FragCoord.z);
	float depthDiff = max(floorDepth - waterDepth, 0.0);

	// Calcula opacidade baseada na profundidade (água mais profunda = mais opaca)
	float alpha = 1.0 - exp(-depthDiff * blend);
	alpha = clamp(alpha, 0.0, 1.0);

	// Mistura cor de fundo com cor da água baseado na opacidade
	vec3 color = mix(backgroundColor, waterColor, alpha);

	// Efeito Fresnel: água reflete mais quando vista de ângulos rasantes
	float NoV = clamp(dot(N, V), 0.0, 1.0);
	float fresnel = pow(1.0 - NoV, 5.0) * fresnelStrength;
	fresnel = clamp(fresnel, 0.0, 1.0);

	// Aplica reflexão Fresnel
	color = mix(color, backgroundColor, fresnel);

	// Cálculo de espuma baseado na diferença de profundidade
	// Espuma aparece onde a água é rasa (próximo a objetos)
	float foamBasic = 1.0 - (depthDiff / foamDistance);
	foamBasic = clamp(foamBasic + foamBias, 0.0, 1.0);
	float foamFalloff = smoothstep(0.0, 1.0, foamBasic);

	// Amostra textura de espuma com movimento ao longo do tempo
	vec2 foamUV = vWorldPos.xz * foamTileScale;
	float maskValue = texture(foamMask, foamUV + vec2(time * foamScroll, time * foamScroll * 0.7)).r;

	// Combina máscara de espuma com falloff
	float foamMaskCombined = clamp(foamFalloff * maskValue, 0.0, 1.0);

	// Adiciona espuma à cor final
	color = mix(color, foamColor, foamMaskCombined);

	// Cor final com sombras aplicadas
	gl_FragColor = vec4(color*shadow, 1.0);
}
