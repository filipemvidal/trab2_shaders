#include <common>
#include <uv_pars_vertex>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>

attribute vec4 tangent;

// varying vec3 fragPos;
// varying vec3 viewDir;
varying vec2 vUv;
varying vec3 vWorldPos;

// #define PI 3.14159265359

uniform float time;
uniform float u_pointsize;
uniform float u_noise_amp_1;
uniform float u_noise_freq_1;
uniform float u_spd_modifier_1;
uniform float u_noise_amp_2;
uniform float u_noise_freq_2;
uniform float u_spd_modifier_2;

// 2D Random
float random (in vec2 st) {
    return fract(sin(dot(st.xy,
                        vec2(12.9898,78.233)))
                * 43758.5453123);
}

// 2D Noise based on Morgan McGuire @morgan3d
// https://www.shadertoy.com/view/4dS3Wd
float noise (in vec2 st) {
    vec2 i = floor(st);
    vec2 f = fract(st);

    // Four corners in 2D of a tile
    float a = random(i);
    float b = random(i + vec2(1.0, 0.0));
    float c = random(i + vec2(0.0, 1.0));
    float d = random(i + vec2(1.0, 1.0));

    // Smooth Interpolation

    // Cubic Hermine Curve.  Same as SmoothStep()
    vec2 u = f*f*(3.0-2.0*f);
    // u = smoothstep(0.,1.,f);

    // Mix 4 coorners percentages
    return mix(a, b, u.x) +
            (c - a)* u.y * (1.0 - u.x) +
            (d - b) * u.x * u.y;
}

mat2 rotate2d(float angle){
    return mat2(cos(angle),-sin(angle),
              sin(angle),cos(angle));
}

float waveHeight(in vec2 p) {
    float h = 0.0;
    h += noise(p * u_noise_freq_1 + time * u_spd_modifier_1) * u_noise_amp_1;
    h += noise(rotate2d(PI / 4.0) * p.yx * u_noise_freq_2 - time * u_spd_modifier_2 * 0.6) * u_noise_amp_2;
    return h;
}

void main()
{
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
	// fragPos = vec3(modelViewMatrix * vec4(position, 1.0));
	// viewDir = normalize(-(viewMatrix * modelMatrix * vec4(position, 1.0)).xyz);

	gl_PointSize = u_pointsize;
    vec3 displacedPosition = position;
    displacedPosition.z = waveHeight(displacedPosition.xy);

    // Displace built-in transformed position along Z using the wave height
    transformed.z = waveHeight(transformed.xy);

    // Recompute object-space normal via finite differences on the height field
    const float normalEps = 0.05; // small offset in plane space
    float h0 = waveHeight(position.xy);
    float hx = waveHeight(position.xy + vec2(normalEps, 0.0));
    float hy = waveHeight(position.xy + vec2(0.0, normalEps));
    vec3 p0 = vec3(position.x, position.y, h0);
    vec3 px = vec3(position.x + normalEps, position.y, hx);
    vec3 py = vec3(position.x, position.y + normalEps, hy);
    vec3 v1 = px - p0;
    vec3 v2 = py - p0;
    objectNormal = normalize(cross(v1, v2));
    vNormal = normalize(normalMatrix * objectNormal);

    vec4 worldPos = modelMatrix * vec4(transformed, 1.0);
    vWorldPos = worldPos.xyz;

	#include <project_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}
