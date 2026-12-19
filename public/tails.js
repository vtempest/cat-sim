// Include after the tail's "coat" sampler. Keep the source texture's fine
// flyaways and the bend lighting, but remove the ginger bands on solid coats.
export const tailColor = `
vec3 tintTail(vec3 rgb, vec2 uv, float coatId) {
  if (coatId < .5) return rgb;
  vec3 weights = vec3(.48, .39, .13);
  vec3 sampleRGB = textureLod(coat, uv, 1.17).rgb;
  vec3 localRGB = textureLod(coat, uv, 4.6).rgb;
  float strand = dot(sampleRGB - localRGB, weights);
  float light = dot(rgb, weights) - .30 * smoothstep(.78, .98, uv.x);
  float gloss = .125 * light + .30 * light * light + .48 * strand;
  vec3 ink = vec3(.017, .013, .012) + gloss * vec3(.95, .92, 1.);
  ink += vec3(.16, .088, .035) * smoothstep(.49, .84, light + strand);
  ink = max(ink, vec3(.009));
  if (coatId < 1.5) return ink;
  if (coatId < 2.5) {
    vec3 seal = vec3(.059, .027, .019) + gloss * vec3(1.51, 1.02, .79);
    return max(seal, vec3(.012)) * mix(1.33, .85, smoothstep(.18, .8, uv.x));
  }

  // Boundaries follow the hairs as the whole ribbon swishes and coils.
  float v = uv.y;
  float u = uv.x + .027 * sin(13. * v) + .012 * sin(24. * v + uv.x * 17.) + strand * .24;
  float calicoSpot = smoothstep(.27, .33, u) * (1. - smoothstep(.55, .62, u));
  vec3 calico = mix(ink, rgb, calicoSpot);
  vec3 cream = vec3(1., .955, .91) * (.43 + .51 * dot(rgb, weights) + .42 * strand);
  if(coatId<3.5)return mix(calico,cream,smoothstep(.826,.872,u));
  float grain=dot(rgb,weights);
  vec3 silver=vec3(1.,.992,1.02)*(.09+.83*grain+.35*strand);
  float ring=smoothstep(-.52,.94,cos((u-.16*strand)*39.+.48*sin(5.*v)+strand*2.1));
  float tuft=1.-smoothstep(.86,.93,u);
  vec3 white=vec3(1.,.967,.938)*(.53+.49*grain+.45*strand);
  if(coatId<4.5)return mix(ink,silver,tuft*(1.-.74*ring));
  if(coatId<5.5)return white;
  if(coatId<6.5)return mix(white,vec3(1.,.76,.49)*(.32+grain),.66);
  if(coatId<7.5){
    // Copper guard hairs lie in loose streaks along the tail. Let the
    // strand contrast break up their edges as the ribbon flexes.
    float mottling=.36*sin(69.*u+31.*v)+.32*sin(107.*uv.x-69.*v)+.22*sin(171.*u+105.*v);
    float copper=smoothstep(-.35,1.05,mottling+2.76*strand);
    vec3 cinnamon=vec3(1.,.48,.14)*(.27+.85*light+1.48*strand);
    return mix(ink*1.10,cinnamon,(.04+.93*copper)*(.50+.5*tuft));
  }
  if(coatId<8.5)return ink*.82;
  if(coatId<9.5)return vec3(.94,.956,1.01)*(.158+.4*grain+.57*strand);
  if(coatId<10.5)return mix(ink,rgb*vec3(1.,.97,.94),tuft*(1.-.91*ring));
  return mix(ink,white,smoothstep(.84,.92,u));

}
`
