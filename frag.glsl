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

void main()
{
	float shadow = getShadowMask();
	shadow = smoothstep(0.3, 1.0, shadow);
	shadow = mix(1.0, shadow, shadowStrength);
	gl_FragColor = vec4(waterColor * shadow, 0.5);
}
