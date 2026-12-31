import { FACE, FACE_STEP, WHITE, WHITE_STEP } from "./characterFace";

/** The size the face was measured at. The video itself may be smaller. */
const WIDTH = 1024;
const HEIGHT = 1440;

const VERTEX = `#version 300 es
in vec2 corner;
out vec2 at;
void main() {
  at = vec2(corner.x + 1.0, 1.0 - corner.y) * 0.5 * vec2(${WIDTH}.0, ${HEIGHT}.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

/**
 * The video only turns his head sideways. This reworks each picture a little so he can also look up and down:
 * the irises slide inside the eyeballs, the brows follow, and the middle of the face nods along.
 */
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
out vec4 result;
uniform sampler2D picture;
uniform vec4 ball[2];
uniform float tilt[2];
uniform vec4 iris[2];
uniform vec2 nose;
uniform vec3 white[18];
/** -1 looks up, 1 looks down. */
uniform float pitch;

const float NOD = 20.0;
const float BROWS = 9.0;
/** His lower lid sits closer to the iris than the upper one. */
const float GAZE_UP = 25.0;
const float GAZE_DOWN = 21.0;

float bump(vec2 from, vec2 size) {
  vec2 d = from / size;
  return exp(-dot(d, d));
}

vec3 sampleAt(vec2 p) {
  return texture(picture, p / vec2(${WIDTH}.0, ${HEIGHT}.0)).rgb;
}

/** From picture pixels to a circle of radius 1 around the middle of the eyeball. */
vec2 intoBall(vec2 p, int eye) {
  vec2 d = p - ball[eye].xy;
  float c = cos(tilt[eye]);
  float s = sin(tilt[eye]);
  return vec2(d.x * c + d.y * s, d.y * c - d.x * s) / ball[eye].zw;
}

/** The white of the eye as it would look without an iris in front of it. */
vec3 whiteAt(vec2 b, int eye) {
  // It was measured up to just inside the lids.
  b *= min(1.0, 0.94 / max(0.94, length(b)));
  int n = eye * 9;
  float r = dot(b, b);
  r = r * r * r;
  return white[n] + white[n + 1] * b.x + white[n + 2] * b.y + white[n + 3] * b.x * b.x + white[n + 4] * b.x * b.y +
    white[n + 5] * b.y * b.y + r * (white[n + 6] + white[n + 7] * b.x + white[n + 8] * b.y);
}

/** Paints the iris out where it is, and in again where he looks. */
vec3 look(vec3 color, vec2 p, int eye) {
  vec2 b = intoBall(p, eye);
  float rim = length(b);
  if (rim >= 1.03) {
    return color;
  }
  vec4 pupil = iris[eye];

  // Browsers decode video colours slightly differently, so match the white to what is really there,
  // on the side of the eye that the iris leaves free.
  vec2 clear = vec2(pupil.x < ball[eye].x ? 0.84 : -0.84, 0.0);
  vec3 tint = sampleAt(ball[eye].xy + clear * ball[eye].zw) / max(vec3(0.05), whiteAt(clear, eye));
  tint = clamp(tint, 0.9, 1.1);
  float old = length((p - pupil.xy) / pupil.zw);
  vec3 painted = mix(whiteAt(b, eye) * tint, color, smoothstep(1.12, 1.5, old));

  vec2 slide = vec2(0.0, pitch * (pitch < 0.0 ? GAZE_UP : GAZE_DOWN));
  float inside = length((p - slide - pupil.xy) / pupil.zw);
  vec2 from = p - slide;
  float fromRim = length(intoBall(from, eye));
  from = mix(ball[eye].xy, from, min(1.0, 0.93 / max(0.93, fromRim)));
  painted = mix(sampleAt(from), painted, smoothstep(0.94, 1.0, inside));

  return mix(color, painted, smoothstep(1.03, 0.98, rim) * smoothstep(0.0, 0.06, abs(pitch)));
}

void main() {
  vec2 p = at;
  p.y -= pitch * NOD * bump(at - nose + vec2(0.0, 50.0), vec2(215.0, 235.0));
  float lift = bump(p - ball[0].xy + vec2(0.0, 132.0), vec2(105.0, 46.0)) +
    bump(p - ball[1].xy + vec2(0.0, 132.0), vec2(105.0, 46.0));
  p.y -= pitch * BROWS * min(1.0, lift);
  result = vec4(look(look(sampleAt(p), p, 0), p, 1), 1.0);
}`;

/** The measured row for this frame, or a mix of the two rows around it. */
function rowAt(rows: number[][], step: number, frame: number) {
  const place = Math.max(0, Math.min(rows.length - 1.001, frame / step));
  const row = Math.floor(place);
  const part = place - row;
  return rows[row].map((value, index) => value + (rows[row + 1][index] - value) * part);
}

export type Painter = {
  /** Takes over the picture the video shows now, which is this frame. */
  load: (frame: number) => void;
  /** Draws it with his eyes turned up (-1) to down (1). */
  draw: (pitch: number) => void;
};

/** Returns null where WebGL 2 is missing. The video can be shown as it is then. */
export function createPainter(canvas: HTMLCanvasElement, video: HTMLVideoElement): Painter | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
  if (!gl) {
    return null;
  }

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    return null;
  }
  gl.useProgram(program);

  // One triangle that covers the whole picture.
  const corner = gl.getAttribLocation(program, "corner");
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

  const [ball, tilt, iris, nose, white, pitchAt] = ["ball", "tilt", "iris", "nose", "white", "pitch"].map((name) =>
    gl.getUniformLocation(program, name),
  );

  return {
    load(frame) {
      if (canvas.width !== video.videoWidth) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);

      const face = rowAt(FACE, FACE_STEP, frame);
      gl.uniform4fv(ball, [...face.slice(0, 4), ...face.slice(9, 13)]);
      gl.uniform1fv(tilt, [(face[4] * Math.PI) / 180, (face[13] * Math.PI) / 180]);
      gl.uniform4fv(iris, [...face.slice(5, 9), ...face.slice(14, 18)]);
      gl.uniform2fv(nose, face.slice(18, 20));
      gl.uniform3fv(white, rowAt(WHITE, WHITE_STEP, frame).map((value) => value / 255));
    },
    draw(pitch) {
      gl.uniform1f(pitchAt, pitch);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
