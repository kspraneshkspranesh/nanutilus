"use strict";

/**
 * Nautilus Gyroscope
 * Phase 2: Deep-Sea Canvas & Responsive Viewport
 */

const viewport = {
  canvas: null,
  ctx: null,
  width: 0,
  height: 0,
  dpr: 1,
};

function resizeCanvas() {
  if (!viewport.canvas || !viewport.ctx) return;

  viewport.dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewport.width = window.innerWidth;
  viewport.height = window.innerHeight;

  viewport.canvas.width = Math.floor(viewport.width * viewport.dpr);
  viewport.canvas.height = Math.floor(viewport.height * viewport.dpr);
  viewport.ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);

  renderOceanBackground();
}

function renderOceanBackground() {
  const { ctx, width, height } = viewport;
  if (!ctx) return;

  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, "#0a3b5c");
  oceanGrad.addColorStop(0.45, "#06233b");
  oceanGrad.addColorStop(1, "#020d18");

  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle volumetric light rays from the surface
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const rayX = width * (0.18 + i * 0.22);
    const rayWidth = width * 0.12;
    const rayGrad = ctx.createLinearGradient(rayX, 0, rayX + rayWidth * 0.5, height * 0.75);
    rayGrad.addColorStop(0, "rgba(120, 220, 255, 0.08)");
    rayGrad.addColorStop(1, "rgba(120, 220, 255, 0)");

    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(rayX - rayWidth * 0.3, 0);
    ctx.lineTo(rayX + rayWidth * 0.3, 0);
    ctx.lineTo(rayX + rayWidth * 1.1, height * 0.8);
    ctx.lineTo(rayX - rayWidth * 0.6, height * 0.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

window.addEventListener("DOMContentLoaded", () => {
  viewport.canvas = document.getElementById("gameCanvas");
  viewport.ctx = viewport.canvas.getContext("2d");

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
});
