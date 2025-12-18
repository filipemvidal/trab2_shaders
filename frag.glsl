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
uniform vec3 foamColor;
uniform vec2 resolution;
uniform float cameraNear;
uniform float cameraFar;
uniform float threshold;
uniform float time;
uniform sampler2D tDepth;
uniform sampler2D tDudv;
uniform float shadowStrength;
uniform Material material;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 viewDir;
varying vec3 fragPos;

float getDepth(vec2 screenPosition)
{
	return unpackRGBAToDepth(texture2D(tDepth, screenPosition));
}

float getViewZ(float depth)
{
	if (isOrthographic)
		return orthographicDepthToViewZ(depth, cameraNear, cameraFar);
	else
		return perspectiveDepthToViewZ(depth, cameraNear, cameraFar);
}

void main()
{
	vec2 screenUV = gl_FragCoord.xy / resolution;
	float fragmentLinearEyeDepth = getViewZ(gl_FragCoord.z);
	float linearEyeDepth = getViewZ(getDepth(screenUV));
	float diff = saturate(fragmentLinearEyeDepth - linearEyeDepth);

	vec2 displacement = texture2D(tDudv, (vUv * 2.0) - time * 0.05).rg;
	displacement = ((displacement * 2.0) - 1.0);
	diff += displacement.x;

	vec3 normal = normalize(vNormal);
	vec3 viewDirection = normalize(viewDir);
	const float eta = 1.0 / 1.333333;
	vec3 refractedDir = refract(-viewDirection, normal, eta);
	float refractionFactor = clamp(1.0 - refractedDir.y * 0.5, 0.0, 1.0);

	float shadow = getShadowMask();
	shadow = smoothstep(0.3, 1.0, shadow);
	shadow = mix(1.0, shadow, shadowStrength);
	vec3 waterBase = mix(foamColor, waterColor, step(threshold, diff));
	// waterBase = mix(waterBase, waterColor, refractionFactor);
	gl_FragColor = vec4(waterBase * shadow, 0.5);
}
