import { Filter, GlProgram, GpuProgram, UniformGroup } from 'pixi.js';

const vertex = `
precision highp float;
in vec2 aPosition;
out vec2 vTextureCoord;
out vec2 vOutputCoord;
out vec2 vOutputScale;
out float vAspect;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;

void main() {
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  gl_Position = vec4(position, 0.0, 1.0);
  vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
  vOutputCoord = aPosition;
  vOutputScale = uOutputFrame.zw * uInputSize.zw;
  vAspect = max(1.0, uOutputFrame.z) / max(1.0, uOutputFrame.w);
}
`;

const fragment = `
precision highp float;
in vec2 vTextureCoord;
in vec2 vOutputCoord;
in vec2 vOutputScale;
in float vAspect;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputClamp;
uniform vec2 uFisheye;

void main() {
  float aspect = vAspect;
  vec2 centered = vOutputCoord * 2.0 - 1.0;
  centered.x *= aspect;
  float radius2 = min(1.0, dot(centered, centered) / (aspect * aspect + 1.0));
  float direction = uFisheye.y > 0.5 ? 1.0 : -1.0;
  float profile = direction > 0.0 ? 0.75 : 0.45;
  float curvature = uFisheye.x * radius2 * profile;
  float distortion = direction > 0.0
    ? (1.0 + curvature) / (1.0 + uFisheye.x * profile)
    : 1.0 - curvature;
  centered *= distortion;
  centered.x /= aspect;
  vec2 mappedCoord = centered * 0.5 + 0.5;
  vec2 sourceUv = vTextureCoord + (mappedCoord - vOutputCoord) * vOutputScale;
  finalColor = texture(uTexture, clamp(sourceUv, uInputClamp.xy, uInputClamp.zw));
}
`;

const gpuSource = `
struct GlobalFilterUniforms {
  uInputSize: vec4<f32>,
  uInputPixel: vec4<f32>,
  uInputClamp: vec4<f32>,
  uOutputFrame: vec4<f32>,
  uGlobalFrame: vec4<f32>,
  uOutputTexture: vec4<f32>,
};

struct FisheyeUniforms {
  uFisheye: vec2<f32>,
};

@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;
@group(0) @binding(1) var uTexture: texture_2d<f32>;
@group(0) @binding(2) var uSampler: sampler;
@group(1) @binding(0) var<uniform> fisheyeUniforms: FisheyeUniforms;

struct VSOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) outputUv: vec2<f32>,
};

fn filterVertexPosition(aPosition: vec2<f32>) -> vec4<f32> {
  var position = aPosition * gfu.uOutputFrame.zw + gfu.uOutputFrame.xy;
  position.x = position.x * (2.0 / gfu.uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * gfu.uOutputTexture.z / gfu.uOutputTexture.y) - gfu.uOutputTexture.z;
  return vec4(position, 0.0, 1.0);
}

fn filterTextureCoord(aPosition: vec2<f32>) -> vec2<f32> {
  return aPosition * (gfu.uOutputFrame.zw * gfu.uInputSize.zw);
}

@vertex
fn mainVertex(@location(0) aPosition: vec2<f32>) -> VSOutput {
  return VSOutput(filterVertexPosition(aPosition), filterTextureCoord(aPosition), aPosition);
}

@fragment
fn mainFragment(@location(0) uv: vec2<f32>, @location(1) outputUv: vec2<f32>) -> @location(0) vec4<f32> {
  let aspect = max(1.0, gfu.uOutputFrame.z) / max(1.0, gfu.uOutputFrame.w);
  var centered = outputUv * 2.0 - 1.0;
  centered.x *= aspect;
  let radius2 = min(1.0, dot(centered, centered) / (aspect * aspect + 1.0));
  let direction = select(-1.0, 1.0, fisheyeUniforms.uFisheye.y > 0.5);
  let profile = select(0.45, 0.75, fisheyeUniforms.uFisheye.y > 0.5);
  let curvature = fisheyeUniforms.uFisheye.x * radius2 * profile;
  let barrelDistortion = (1.0 + curvature) / (1.0 + fisheyeUniforms.uFisheye.x * profile);
  let fisheyeDistortion = 1.0 - curvature;
  centered *= select(fisheyeDistortion, barrelDistortion, direction > 0.0);
  centered.x /= aspect;
  let mappedCoord = centered * 0.5 + 0.5;
  let sourceUv = uv + (mappedCoord - outputUv) * (gfu.uOutputFrame.zw * gfu.uInputSize.zw);
  return textureSample(uTexture, uSampler, clamp(sourceUv, gfu.uInputClamp.xy, gfu.uInputClamp.zw));
}
`;

export class FisheyeFilter extends Filter {
  public constructor() {
    super({
      glProgram: GlProgram.from({ vertex, fragment, name: 'fisheye-filter' }),
      gpuProgram: GpuProgram.from({
        vertex: { source: gpuSource, entryPoint: 'mainVertex' },
        fragment: { source: gpuSource, entryPoint: 'mainFragment' },
        name: 'fisheye-filter',
      }),
      resources: {
        fisheyeUniforms: new UniformGroup({
          uFisheye: { value: new Float32Array([0, 1]), type: 'vec2<f32>' },
        }),
      },
    });
  }

  public setStrength(strength: number, _aspect: number, mode: 'fisheye' | 'barrel' = 'fisheye') {
    const clamped = Number.isFinite(strength) ? Math.max(0, Math.min(1, strength)) : 0;
    this.resources.fisheyeUniforms.uniforms.uFisheye[0] = clamped;
    this.resources.fisheyeUniforms.uniforms.uFisheye[1] = mode === 'barrel' ? 1 : 0;
  }
}
