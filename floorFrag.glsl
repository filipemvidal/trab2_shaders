#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>

uniform sampler2D myTexture;
uniform float tileScale;

varying vec3 vWorldPos;

void main() {

    vec2 worldUV = vWorldPos.xz * tileScale;
    vec3 color = texture2D(myTexture, worldUV).rgb;

    float shadow = getShadowMask();

    gl_FragColor = vec4(color * shadow, 1.0);
}
