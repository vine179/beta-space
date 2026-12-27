import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/* ------------------------------- Depth parallax ----------------------------
   Each scene draws its image on a WebGL canvas. A depth map built from the
   image (vertical position + luminance) drives a screen-space warp: pixels
   that are "near" shift more than pixels that are "far" while the page
   scrolls or the pointer moves. The result is a layered, 3D-like parallax
   from a single flat image.
   ------------------------------------------------------------------------- */

const VERTEX = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uImage;
uniform sampler2D uDepth;
uniform float uImgAspect;
uniform float uCanvasAspect;
uniform float uZoom;
uniform float uScroll;
uniform vec2 uPointer;
uniform float uScrollAmount;
uniform float uPointerAmount;

vec2 cover(vec2 screen) {
  // Cover-fit: a wider image crops left and right, a taller image crops top
  // and bottom, so every canvas frame shows the full picture without streaks.
  vec2 s = vec2(1.0);
  if (uImgAspect > uCanvasAspect) {
    s.x = uCanvasAspect / uImgAspect;
  } else {
    s.y = uImgAspect / uCanvasAspect;
  }
  return (screen - 0.5) * s / uZoom + 0.5;
}

void main() {
  float depth = texture2D(uDepth, cover(vUv)).r;
  float weight = depth - 0.5;

  vec2 shift = vec2(
    weight * uPointer.x * uPointerAmount,
    weight * (uScroll * uScrollAmount + uPointer.y * uPointerAmount)
  );

  vec2 uv = clamp(cover(vUv + shift), 0.001, 0.999);
  gl_FragColor = vec4(texture2D(uImage, uv).rgb, 1.0);
}`;

const DEFAULTS = {
  zoom: 1.08,
  scrollAmount: 0.15,
  pointerAmount: 0.035,
  vertical: 0.95,
  luma: 0.5,
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function readBackgroundUrl(el) {
  const match = getComputedStyle(el).backgroundImage.match(/url\(["']?(.*?)["']?\)/);
  return match ? match[1] : null;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/* Build a rough depth map for an image: bottom pixels and dark shapes read as
   closer; bright sky reads as farther. Returns RGBA data ready to upload. */
function buildDepthMap(img, vertical, luma) {
  const width = 160;
  const height = Math.max(1, Math.round((width * img.naturalHeight) / img.naturalWidth));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  // Cover-fit the image into the map so its space matches the shader.
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const mapAspect = width / height;
  let dw = width;
  let dh = height;
  if (imgAspect > mapAspect) {
    dh = width / imgAspect;
  } else {
    dw = height * imgAspect;
  }
  ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);

  const source = ctx.getImageData(0, 0, width, height).data;
  const output = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1); // 0 = top, 1 = bottom
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const lum = (0.299 * source[i] + 0.587 * source[i + 1] + 0.114 * source[i + 2]) / 255;

      let depth = 0.5 + (v - 0.5) * vertical + (0.5 - lum) * luma;
      depth = clamp(0.5 + (depth - 0.5) * 1.3, 0, 1);

      const value = Math.round(depth * 255);
      output[i] = value;
      output[i + 1] = value;
      output[i + 2] = value;
      output[i + 3] = 255;
    }
  }

  return { data: output, width, height };
}

function compileProgram(gl) {
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error("Shader compile failed");
    return shader;
  };

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Program link failed");
  return program;
}

function uploadTexture(gl, source, width, height) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (width === undefined) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }
  return texture;
}

function createScene(config, img) {
  const target = document.querySelector(config.target);
  const trigger = document.querySelector(config.trigger ?? config.target);
  if (!target || !trigger) return null;

  const opts = { ...DEFAULTS, ...config };
  const canvas = document.createElement("canvas");
  canvas.className = "depth-canvas";
  canvas.setAttribute("aria-hidden", "true");

  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false });
  if (!gl) return null;

  let program;
  try {
    program = compileProgram(gl);
  } catch {
    return null;
  }

  const uniforms = {
    uImage: gl.getUniformLocation(program, "uImage"),
    uDepth: gl.getUniformLocation(program, "uDepth"),
    uImgAspect: gl.getUniformLocation(program, "uImgAspect"),
    uCanvasAspect: gl.getUniformLocation(program, "uCanvasAspect"),
    uZoom: gl.getUniformLocation(program, "uZoom"),
    uScroll: gl.getUniformLocation(program, "uScroll"),
    uPointer: gl.getUniformLocation(program, "uPointer"),
    uScrollAmount: gl.getUniformLocation(program, "uScrollAmount"),
    uPointerAmount: gl.getUniformLocation(program, "uPointerAmount"),
  };
  const position = gl.getAttribLocation(program, "aPosition");

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const imageTexture = uploadTexture(gl, img);
  const depthMap = buildDepthMap(img, opts.vertical, opts.luma);
  const depthTexture = uploadTexture(gl, depthMap.data, depthMap.width, depthMap.height);

  const imgAspect = img.naturalWidth / img.naturalHeight;

  target.appendChild(canvas);

  const state = {
    scroll: 0,
    scrollTarget: 0,
    pointerX: 0,
    pointerY: 0,
    pointerTargetX: 0,
    pointerTargetY: 0,
    visible: true,
    width: 0,
    height: 0,
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.round(target.clientWidth * dpr));
    const height = Math.max(1, Math.round(target.clientHeight * dpr));
    if (width === state.width && height === state.height) return;
    state.width = width;
    state.height = height;
    canvas.width = width;
    canvas.height = height;
  }

  function render() {
    gl.viewport(0, 0, state.width, state.height);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, imageTexture);
    gl.uniform1i(uniforms.uImage, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, depthTexture);
    gl.uniform1i(uniforms.uDepth, 1);

    gl.uniform1f(uniforms.uImgAspect, imgAspect);
    gl.uniform1f(uniforms.uCanvasAspect, state.width / state.height);
    gl.uniform1f(uniforms.uZoom, opts.zoom);
    gl.uniform1f(uniforms.uScroll, state.scroll);
    gl.uniform2f(uniforms.uPointer, state.pointerX, state.pointerY);
    gl.uniform1f(uniforms.uScrollAmount, opts.scrollAmount);
    gl.uniform1f(uniforms.uPointerAmount, opts.pointerAmount);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  resize();
  render();

  const resizeObserver = new ResizeObserver(() => {
    resize();
    render();
  });
  resizeObserver.observe(target);

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          state.visible = entry.isIntersecting;
          if (state.visible) render();
        });
      },
      { rootMargin: "25% 0px" },
    );
    observer.observe(target);
  }

  ScrollTrigger.create({
    trigger,
    start: "top bottom",
    end: "bottom top",
    onUpdate: (self) => {
      state.scrollTarget = self.progress * 2 - 1;
    },
    onRefresh: (self) => {
      state.scrollTarget = self.progress * 2 - 1;
    },
  });

  return {
    state,
    render,
    step(pointer) {
      if (!state.visible) return false;

      state.pointerTargetX = pointer.nx;
      state.pointerTargetY = pointer.ny;

      const scrollDiff = state.scrollTarget - state.scroll;
      const pxDiff = state.pointerTargetX - state.pointerX;
      const pyDiff = state.pointerTargetY - state.pointerY;

      if (Math.abs(scrollDiff) < 0.0004 && Math.abs(pxDiff) < 0.0004 && Math.abs(pyDiff) < 0.0004) {
        return false;
      }

      const ease = 0.14;
      state.scroll += scrollDiff * ease;
      state.pointerX += pxDiff * ease;
      state.pointerY += pyDiff * ease;
      render();
      return true;
    },
  };
}

function webglAvailable() {
  try {
    const test = document.createElement("canvas");
    return Boolean(test.getContext("webgl") || test.getContext("experimental-webgl"));
  } catch {
    return false;
  }
}

/* Mount every scene. Resolves true when at least one canvas is running, or
   false when WebGL is missing and the CSS fallback should run. */
export async function mountDepthParallax(configs) {
  if (!webglAvailable()) return false;

  const scenes = [];

  await Promise.all(
    configs.map(async (config) => {
      const target = document.querySelector(config.target);
      const src = config.image ?? (target ? readBackgroundUrl(target) : null);
      if (!src) return;

      try {
        const img = await loadImage(src);
        const scene = createScene(config, img);
        if (scene) scenes.push(scene);
      } catch {
        // Skip this scene; the original image stays visible.
      }
    }),
  );

  if (!scenes.length) return false;

  const pointer = { nx: 0, ny: 0 };

  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      pointer.nx = event.clientX / window.innerWidth - 0.5;
      pointer.ny = event.clientY / window.innerHeight - 0.5;
    },
    { passive: true },
  );

  gsap.ticker.add(() => {
    scenes.forEach((scene) => {
      scene.step(pointer);
    });
  });

  ScrollTrigger.refresh();
  return true;
}
