"use client";

import { useEffect, useRef, useState } from "react";

export interface ShaderPalette {
  name: string;
  base: string;
  textColor: string;
  mutedTextColor: string;
  badgeBg: string;
  iconBg: string;
  iconColor: string;
  edgeColor: string;
  backBg: string;
  c1: [number, number, number];
  c2: [number, number, number];
  c3: [number, number, number];
  accent: [number, number, number];
  speed: number;
}

export const SHADER_PALETTES: ShaderPalette[] = [
  {
    // 0: Fresh Morning Meadow (Villages Connected)
    name: "Morning Meadow",
    base: "#E9F5EC",
    textColor: "#143D2B",
    mutedTextColor: "#2F6649",
    badgeBg: "rgba(255, 255, 255, 0.72)",
    iconBg: "rgba(255, 255, 255, 0.85)",
    iconColor: "#174C38",
    edgeColor: "#9FD1B0",
    backBg: "linear-gradient(135deg, #174C38 0%, #246A4D 55%, #378762 100%)",
    c1: [0.91, 0.96, 0.92],
    c2: [0.76, 0.90, 0.80],
    c3: [0.56, 0.81, 0.65],
    accent: [0.98, 0.96, 0.84],
    speed: 0.45,
  },
  {
    // 1: Morning Sky & Crop Mist (Registered Shopkeepers)
    name: "Sky & Sprout",
    base: "#E9F5F4",
    textColor: "#123D3A",
    mutedTextColor: "#296660",
    badgeBg: "rgba(255, 255, 255, 0.72)",
    iconBg: "rgba(255, 255, 255, 0.85)",
    iconColor: "#155E57",
    edgeColor: "#9ED2CB",
    backBg: "linear-gradient(135deg, #134E4A 0%, #1E6E67 55%, #2D8C82 100%)",
    c1: [0.91, 0.96, 0.96],
    c2: [0.76, 0.91, 0.89],
    c3: [0.55, 0.81, 0.78],
    accent: [0.95, 0.98, 0.88],
    speed: 0.42,
  },
  {
    // 2: Golden Harvest Wheat (Average Bulk Savings)
    name: "Golden Harvest",
    base: "#FDF6E4",
    textColor: "#4A3410",
    mutedTextColor: "#7A5A20",
    badgeBg: "rgba(255, 255, 255, 0.75)",
    iconBg: "rgba(255, 255, 255, 0.88)",
    iconColor: "#9A6712",
    edgeColor: "#E8CB8B",
    backBg: "linear-gradient(135deg, #6B4B12 0%, #8F651A 55%, #B58225 100%)",
    c1: [0.99, 0.96, 0.89],
    c2: [0.98, 0.90, 0.71],
    c3: [0.94, 0.80, 0.49],
    accent: [0.87, 0.95, 0.85],
    speed: 0.4,
  },
  {
    // 3: Spring Field & Foliage (Orders Fulfilled)
    name: "Spring Field",
    base: "#EEF6E8",
    textColor: "#1D421B",
    mutedTextColor: "#3D6E38",
    badgeBg: "rgba(255, 255, 255, 0.72)",
    iconBg: "rgba(255, 255, 255, 0.85)",
    iconColor: "#265E22",
    edgeColor: "#B3D6A4",
    backBg: "linear-gradient(135deg, #1F4E20 0%, #2F6E30 55%, #438C43 100%)",
    c1: [0.93, 0.97, 0.91],
    c2: [0.81, 0.91, 0.76],
    c3: [0.64, 0.83, 0.56],
    accent: [0.98, 0.95, 0.81],
    speed: 0.48,
  },
  {
    // 4: Soft Sky Breeze
    name: "Sky Breeze",
    base: "#EDF5FC",
    textColor: "#153854",
    mutedTextColor: "#2E5E82",
    badgeBg: "rgba(255, 255, 255, 0.72)",
    iconBg: "rgba(255, 255, 255, 0.85)",
    iconColor: "#1A5685",
    edgeColor: "#A9CCE8",
    backBg: "linear-gradient(135deg, #16446B 0%, #226094 55%, #327BB8 100%)",
    c1: [0.93, 0.96, 0.99],
    c2: [0.79, 0.89, 0.97],
    c3: [0.60, 0.79, 0.93],
    accent: [0.96, 0.98, 0.89],
    speed: 0.42,
  },
];

const VERTEX_SHADER_SRC = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Fast analytical wave shader (very light on GPU for smooth 60/120Hz scrolling)
const FRAGMENT_SHADER_SRC = `
  precision mediump float;
  varying vec2 v_uv;

  uniform float u_time;
  uniform vec3 u_c1;
  uniform vec3 u_c2;
  uniform vec3 u_c3;
  uniform vec3 u_accent;

  void main() {
    vec2 uv = v_uv;
    float t = u_time;

    float w1 = sin(uv.x * 3.1 + t * 0.9) * cos(uv.y * 2.4 - t * 0.7);
    float w2 = sin((uv.x + uv.y) * 2.6 - t * 0.6) * 0.5 + 0.5;
    float blend = clamp(0.45 + 0.35 * w1 + 0.25 * (w2 - 0.5), 0.0, 1.0);

    vec3 col = mix(u_c1, u_c2, smoothstep(0.15, 0.6, blend));
    col = mix(col, u_c3, smoothstep(0.55, 0.95, blend));

    float sunGlow = exp(-3.5 * distance(uv, vec2(0.25 + 0.1 * sin(t * 0.4), 0.2)));
    col = mix(col, u_accent, sunGlow * 0.45);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function ShaderCanvas({ paletteIndex }: { paletteIndex: number }) {
  const palette = SHADER_PALETTES[paletteIndex % SHADER_PALETTES.length];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isVisibleRef = useRef<boolean>(true);
  const [useFallback] = useState<boolean>(() => typeof window === "undefined");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });

    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_position");
    const timeLoc = gl.getUniformLocation(program, "u_time");
    const c1Loc = gl.getUniformLocation(program, "u_c1");
    const c2Loc = gl.getUniformLocation(program, "u_c2");
    const c3Loc = gl.getUniformLocation(program, "u_c3");
    const accentLoc = gl.getUniformLocation(program, "u_accent");

    // Fixed lightweight render resolution so smooth gradients never stress GPU or cause layout thrashing
    canvas.width = 240;
    canvas.height = 150;
    gl.viewport(0, 0, canvas.width, canvas.height);

    let rafId = 0;
    let lastDraw = 0;
    const startTime = performance.now() + paletteIndex * 1100;

    const renderFrame = (now: number) => {
      if (!isVisibleRef.current) {
        rafId = 0;
        return;
      }
      // Cap shader redraw at ~30fps so page scrolling remains silky smooth at 60/120Hz
      if (now - lastDraw >= 33) {
        lastDraw = now;
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

        const elapsed = ((now - startTime) / 1000) * palette.speed;
        gl.uniform1f(timeLoc, elapsed);
        gl.uniform3fv(c1Loc, palette.c1);
        gl.uniform3fv(c2Loc, palette.c2);
        gl.uniform3fv(c3Loc, palette.c3);
        gl.uniform3fv(accentLoc, palette.accent);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        isVisibleRef.current = visible;
        if (visible && rafId === 0) {
          rafId = requestAnimationFrame(renderFrame);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      if (buffer) gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [palette, paletteIndex]);

  const toRgb = (c: [number, number, number]) =>
    `rgb(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)})`;

  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 25% 20%, ${toRgb(palette.accent)}, transparent 55%), linear-gradient(135deg, ${toRgb(palette.c1)}, ${toRgb(palette.c2)}, ${toRgb(palette.c3)})`,
        }}
      />
      {!useFallback && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full pointer-events-none"
        />
      )}
    </>
  );
}

export function getPaletteGradient(paletteIndex: number) {
  const palette = SHADER_PALETTES[paletteIndex % SHADER_PALETTES.length];
  return palette.backBg;
}

export const SHADERS_MAP = SHADER_PALETTES.map((_, idx) => {
  function ShaderLayer() {
    return <ShaderCanvas paletteIndex={idx} />;
  }
  return ShaderLayer;
});
