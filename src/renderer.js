import { FINISH, TRACE } from './shader.js';

// Two triangles would do, but one big one covers the whole screen too.
const COVER = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`;

export const VIEW = {
  time: 0, gravity: 1, discAmount: 1,
  camDistance: 23, camAngle: 0.4, camHeight: 0.1, tilt: -0.18, zoom: 0.36,
  photoSize: 5.5, photoDistance: 14, photoAt: [0, 0],
};

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL 2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) {
    throw new Error('This graphics card cannot draw to bright textures');
  }

  function program(source) {
    const made = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, COVER], [gl.FRAGMENT_SHADER, source]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
      throw new Error(gl.getAttachedShaders(made).map((s) => gl.getShaderInfoLog(s)).join('\n'));
    }
    const places = new Map();
    const place = (name) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(made, name));
      return places.get(name);
    };
    return { made, place };
  }

  function texture() {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return made;
  }

  const trace = program(TRACE), finish = program(FINISH);
  const photo = texture(), target = gl.createFramebuffer();
  let scene = null, width = 0, height = 0;

  return {
    setPhoto(image) {
      gl.bindTexture(gl.TEXTURE_2D, photo);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
    },

    resize(w, h) {
      if (w === width && h === height) return;
      canvas.width = width = w;
      canvas.height = height = h;
      gl.deleteTexture(scene);
      scene = texture();
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA16F, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene, 0);
      gl.viewport(0, 0, w, h);
    },

    draw(view) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.useProgram(trace.made);
      gl.bindTexture(gl.TEXTURE_2D, photo);
      gl.uniform2f(trace.place('size'), width, height);
      for (const [name, value] of Object.entries({ ...VIEW, ...view })) {
        if (Array.isArray(value)) gl.uniform2f(trace.place(name), ...value);
        else gl.uniform1f(trace.place(name), value);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(finish.made);
      gl.bindTexture(gl.TEXTURE_2D, scene);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform2f(finish.place('size'), width, height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// Where a point on screen lands on the photo's plane if light went straight.
// Used to put the photo under your finger.
export function screenToPhoto(x, y, width, height, view = VIEW) {
  const scale = Math.min(width, height * 0.8);
  const ux = (2 * x - width) / scale, uy = (height - 2 * y) / scale;
  const c = Math.cos(view.tilt), s = Math.sin(view.tilt);
  const reach = view.zoom * (view.camDistance + view.photoDistance);
  // The shader's mat2 is written column by column, hence the signs.
  return [(c * ux + s * uy) * reach, (-s * ux + c * uy) * reach];
}
