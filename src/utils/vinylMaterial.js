// Makes the record's material look like pressed vinyl.
//
// A record's grooves are far finer than a pixel at the size it's drawn, so what the eye reads as vinyl is
// their combined shine: the walls of every groove tilt towards or away from the label, which smears each
// lamp's reflection into a streak along the radius. The shader works that out directly, and breaks the streak
// up with coarser rings and track gaps. The label keeps three.js's own shading.
//
// Everything is marked highp because the renderer's default is lowp on iOS, too coarse for this maths.

const VERTEX_DECLARATIONS = /* glsl */ `
varying highp vec2 vDiscPosition;
varying highp vec3 vDiscRadial;
varying highp vec3 vDiscToCamera;
`;

const VERTEX_MAIN = /* glsl */ `
vDiscPosition = position.xz;
vDiscRadial = (modelViewMatrix * vec4(position.x, 0.0, position.z, 0.0)).xyz;
vDiscToCamera = -mvPosition.xyz;
`;

const FRAGMENT_DECLARATIONS = /* glsl */ `
${VERTEX_DECLARATIONS}
// Radii in the model's own units. The record is 10.15 across its radius.
const highp float LABEL_EDGE = 4.16;
const highp float GROOVES_START = 4.75;
const highp float GROOVES_END = 9.75;

highp float vinylHash(highp float n) {
  n = fract(n * 0.1031);
  n *= n + 33.33;
  return fract(2.0 * n * n);
}

// Rings of random brightness, -1 to 1, fading out before they get finer than "size".
highp float vinylRing(highp float radius, highp float size, highp float perUnit) {
  highp float x = radius * perUnit;
  highp float i = floor(x);
  highp float ring = mix(vinylHash(i), vinylHash(i + 1.0), smoothstep(0.0, 1.0, x - i)) * 2.0 - 1.0;
  return ring * (1.0 - smoothstep(0.5, 1.0, size * perUnit));
}

// The average over the pixel, from four samples: crisp grooves that don't shimmer or make moire patterns.
highp float vinylRings(highp float radius, highp float pixel) {
  highp float size = pixel * 0.25;
  highp float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    highp float at = radius + (float(i) - 1.5) * size;
    sum += 0.45 * vinylRing(at, size, 2.5) + 0.55 * vinylRing(at, size, 5.0)
        + 0.7 * vinylRing(at, size, 10.0) + 0.7 * vinylRing(at, size, 20.0);
  }
  return sum * 0.25;
}

// A soft line, never thinner than a pixel; thin lines get fainter instead of flickering.
highp float vinylLine(highp float radius, highp float pixel, highp float at, highp float halfWidth) {
  highp float w = max(halfWidth, pixel);
  highp float d = (radius - at) / w;
  return exp(-d * d) * halfWidth / w;
}

// One lamp's reflection in grooves: narrow around the record, long along the radius.
highp float vinylStreak(highp vec3 toLamp, highp vec3 v, highp vec3 n, highp vec3 radial, highp vec3 around,
    highp float narrow, highp float wide) {
  highp vec3 h = normalize(toLamp + v);
  highp float facing = max(dot(h, n), 0.05);
  highp float a = dot(h, around) / facing;
  highp float r = dot(h, radial) / facing;
  // Turned squarely to the reflection, the whole record would flash grey. A narrower, dimmer streak keeps
  // it black.
  highp float turned = clamp(length(vec2(a, r)) * 1.2, 0.15, 1.0);
  a /= narrow * turned;
  r /= wide;
  return exp(-a * a - r * r) * turned * smoothstep(0.0, 0.35, dot(n, toLamp));
}
`;

const FRAGMENT_MAIN = /* glsl */ `
{
  highp float radius = length(vDiscPosition);
  highp float pixel = max(length(vec2(dFdx(radius), dFdy(radius))), 1e-4);
  highp float vinyl = smoothstep(LABEL_EDGE - 0.5 * pixel, LABEL_EDGE + 0.5 * pixel, radius);

  highp vec3 v = normalize(vDiscToCamera);
  highp vec3 n = normalize(vNormal);
  n *= dot(n, v) < 0.0 ? -1.0 : 1.0;
  highp vec3 radial = vDiscRadial / max(length(vDiscRadial), 1e-4);
  // On the walls of the rim and the centre hole, n points along the radius and the cross product is zero.
  highp vec3 around = cross(n, radial);
  around /= max(length(around), 1e-3);

  highp float grooved = smoothstep(GROOVES_START - 0.1, GROOVES_START + 0.1, radius)
      * (1.0 - smoothstep(GROOVES_END - 0.05, GROOVES_END + 0.05, radius));
  highp float rings = vinylRings(radius, pixel);
  highp float gaps = vinylLine(radius, pixel, 5.75, 0.13) + vinylLine(radius, pixel, 6.95, 0.13)
      + vinylLine(radius, pixel, 7.8, 0.13) + vinylLine(radius, pixel, 8.95, 0.13);
  highp float beads = vinylLine(radius, pixel, LABEL_EDGE + 0.12, 0.06) + vinylLine(radius, pixel, 10.05, 0.09);

  highp float shine = grooved * (1.0 + 1.25 * rings) * (1.0 - 0.8 * min(gaps, 1.0))
      + (1.0 - grooved) * 0.22 + 0.5 * beads;
  highp float narrow = 0.34 + 0.05 * rings * grooved;

  // The scene's lamp, above the record, then two soft ones that only the vinyl sees.
  highp float light = 0.0;
  #if NUM_POINT_LIGHTS > 0
    highp vec3 lampDirection = normalize(pointLights[0].position + vDiscToCamera);
    light += 0.022 * vinylStreak(lampDirection, v, n, radial, around, narrow, 0.75);
  #endif
  light += 0.010 * vinylStreak(normalize(vec3(-0.85, 0.35, 0.55)), v, n, radial, around, narrow, 0.7);
  light += 0.005 * vinylStreak(normalize(vec3(0.8, -0.3, 0.6)), v, n, radial, around, narrow, 0.7);
  // The room, reflected more strongly at a glancing angle.
  light += 0.0045 + 0.009 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);

  outgoingLight = max(outgoingLight, diffuseColor.rgb * 0.09);
  outgoingLight = mix(outgoingLight, vec3(1.0, 0.98, 0.95) * light * max(shine, 0.0), vinyl);
}
#include <opaque_fragment>
`;

export function makeVinyl(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_DECLARATIONS}`)
        .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${FRAGMENT_DECLARATIONS}`)
        .replace('#include <opaque_fragment>', FRAGMENT_MAIN);
  };
  material.needsUpdate = true;
}
