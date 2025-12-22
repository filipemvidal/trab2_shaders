#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>

struct Material
{
	vec3 diffuseColor;
	vec3 specularColor;
	float shininess;
};

uniform vec3 waterColor;
uniform vec2 resolution;
uniform float cameraNear;
uniform float cameraFar;
uniform float shadowStrength;

uniform float refractionStrength;
uniform float blend;
uniform float fresnelStrength;
uniform sampler2D sceneColor;
uniform sampler2D sceneDepth;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPos;

uniform float time;
uniform vec3 foamColor;
uniform float foamDistance;   // distância de queda da espuma
uniform float foamBias;       // bias para controlar “espessura” visual
uniform sampler2D foamMask;   // textura procedural para dar padrão à espuma
uniform float foamTileScale;  // escala de azulejo para a textura de espuma
uniform float foamScroll;     // velocidade de deslocamento da textura de espuma

float getLinearDepth(float depth) {
    float z = depth * 2.0 - 1.0;
    return (2.0 * cameraNear * cameraFar) / (cameraFar + cameraNear - z * (cameraFar - cameraNear));
}

void main()
{
	float shadow = getShadowMask();
	shadow = smoothstep(0.3, 1.0, shadow);
	shadow = mix(1.0, shadow, shadowStrength);

	vec3 N = normalize(vNormal);
	vec3 V = normalize(cameraPosition - vWorldPos);

	vec2 screenUV = gl_FragCoord.xy / resolution.xy;

	vec2 refractUV = screenUV + N.xz * refractionStrength;
	refractUV = clamp(refractUV, 0.001, 0.999);

	vec3 backgroundColor = texture(sceneColor, refractUV).rgb;

	float sceneDepth = texture(sceneDepth, refractUV).r;
	float floorDepth = getLinearDepth(sceneDepth);
	float waterDepth = getLinearDepth(gl_FragCoord.z);
	float depthDiff = max(floorDepth - waterDepth, 0.0);

	float alpha = 1.0 - exp(-depthDiff * blend);
	alpha = clamp(alpha, 0.0, 1.0);

	vec3 color = mix(backgroundColor, waterColor, alpha);

	float NoV = clamp(dot(N, V), 0.0, 1.0);
	float fresnel = pow(1.0 - NoV, 5.0) * fresnelStrength;
	fresnel = clamp(fresnel, 0.0, 1.0);

	color = mix(color, backgroundColor, fresnel);

	float foamBasic = 1.0 - (depthDiff / foamDistance);
	foamBasic = clamp(foamBasic + foamBias, 0.0, 1.0);
	// float foamFalloff = pow(foamBasic, 1.5);
	float foamFalloff = smoothstep(0.0, 1.0, foamBasic);

	vec2 foamUV = vWorldPos.xz * foamTileScale;
	float maskValue = texture(foamMask, foamUV + vec2(time * foamScroll, time * foamScroll * 0.7)).r;

	float foamMaskCombined = clamp(foamFalloff * maskValue, 0.0, 1.0);

	color = mix(color, foamColor, foamMaskCombined);

	gl_FragColor = vec4(color*shadow, 1.0);
}
