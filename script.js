"use strict";

/**
 * Nautilus Gyroscope
 * Phase 22: Final Polish, Mobile Tuning & README
 */

const LEVELS = {
  easy: {
    key: "easy",
    label: "Easy",
    badge: "Calm Depths",
    description: "Gentle currents, wide stability arc, and frequent pearls.",
    colorAccent: "#48e5ff",
    targetTime: 45,
    safeAngle: 0.55,
    drainRate: 14,
    recoverRate: 16,
    driftTorque: 0.16,
    instabilityFactor: 0.85,
    currentStrength: 0.7,
    gustInterval: 6.2,
    obstacleSpawnInterval: 3.3,
    obstacleBaseSpeed: 90,
    pearlSpawnInterval: 1.6,
  },
  medium: {
    key: "medium",
    label: "Medium",
    badge: "Tidal Ridge",
    description: "Stronger alternating currents, narrower safe arc, and faster hazards.",
    colorAccent: "#ffd166",
    targetTime: 60,
    safeAngle: 0.4,
    drainRate: 22,
    recoverRate: 11,
    driftTorque: 0.28,
    instabilityFactor: 1.18,
    currentStrength: 1.35,
    gustInterval: 4.2,
    obstacleSpawnInterval: 2.2,
    obstacleBaseSpeed: 135,
    pearlSpawnInterval: 2.1,
  },
  hard: {
    key: "hard",
    label: "Hard",
    badge: "Abyssal Trench",
    description: "Turbulent surging currents, tight stability arc, and rapid hazards.",
    colorAccent: "#ff5c5c",
    targetTime: 75,
    safeAngle: 0.28,
    drainRate: 30,
    recoverRate: 8,
    driftTorque: 0.42,
    instabilityFactor: 1.52,
    currentStrength: 2.05,
    gustInterval: 2.9,
    obstacleSpawnInterval: 1.5,
    obstacleBaseSpeed: 185,
    pearlSpawnInterval: 2.7,
  },
};

const gameState = {
  status: "menu",
  currentLevelKey: "easy",
  elapsedTime: 0,
  targetTime: 45,
};

function applyLevelConfig(levelKey) {
  const cfg = LEVELS[levelKey] || LEVELS.easy;
  gameState.currentLevelKey = cfg.key;
  gameState.targetTime = cfg.targetTime;
  gameState.elapsedTime = 0;

  stabilityState.safeAngle = cfg.safeAngle;
  stabilityState.drainRate = cfg.drainRate;
  stabilityState.recoverRate = cfg.recoverRate;
  stabilityState.stability = stabilityState.maxStability;

  gyroscope.driftTorque = cfg.driftTorque;
  gyroscope.instabilityFactor = cfg.instabilityFactor;
  gyroscope.tiltAngle = 0;
  gyroscope.angularVelocity = 0;

  currentState.strength = cfg.currentStrength;
  currentState.gustInterval = cfg.gustInterval;
  currentState.activeTorque = 0;
  currentState.targetTorque = 0;

  obstacleState.spawnInterval = cfg.obstacleSpawnInterval;
  obstacleState.baseSpeed = cfg.obstacleBaseSpeed;
  obstacleState.items = [];

  pearlState.spawnInterval = cfg.pearlSpawnInterval;
  pearlState.items = [];

  scoreState.score = 0;
  scoreState.pearlsCollected = 0;

  feedbackState.shakeTime = 0;
  feedbackState.flashAlpha = 0;
  particleState.sparks = [];
}

const viewport = {
  canvas: null,
  ctx: null,
  width: 0,
  height: 0,
  dpr: 1,
};

const gyroscope = {
  x: 0,
  y: 0,
  radius: 76,
  tiltAngle: 0,
  angularVelocity: 0,
  angularAcceleration: 0,
  damping: 0.94,
  maxTiltAngle: Math.PI / 2.2,
  driftTorque: 0.35,
  instabilityFactor: 1.15,
  outerRingAngle: 0.25,
  innerRingAngle: -0.4,
  outerSpinSpeed: 0.9,
  innerSpinSpeed: -1.4,
};

function updateGyroscopePhysics(dt, externalTorque = 0) {
  // Subtle unstable buoyancy torque pushes tilt further when off-center
  const instabilityTorque = Math.sin(gyroscope.tiltAngle) * gyroscope.instabilityFactor;
  const totalTorque = externalTorque + instabilityTorque + gyroscope.driftTorque;

  gyroscope.angularAcceleration = totalTorque;
  gyroscope.angularVelocity += gyroscope.angularAcceleration * dt;
  gyroscope.angularVelocity *= Math.pow(gyroscope.damping, dt * 60);

  gyroscope.tiltAngle += gyroscope.angularVelocity * dt;

  // Clamp tilt angle at physical gimbal stop
  if (gyroscope.tiltAngle > gyroscope.maxTiltAngle) {
    gyroscope.tiltAngle = gyroscope.maxTiltAngle;
    gyroscope.angularVelocity *= -0.3;
  } else if (gyroscope.tiltAngle < -gyroscope.maxTiltAngle) {
    gyroscope.tiltAngle = -gyroscope.maxTiltAngle;
    gyroscope.angularVelocity *= -0.3;
  }

  // Spin gimbal rings based on base spin + angular momentum
  const momentumFactor = 1 + Math.abs(gyroscope.angularVelocity) * 0.4;
  gyroscope.outerRingAngle += gyroscope.outerSpinSpeed * momentumFactor * dt;
  gyroscope.innerRingAngle += gyroscope.innerSpinSpeed * momentumFactor * dt;
}

function resizeCanvas() {
  if (!viewport.canvas || !viewport.ctx) return;

  viewport.dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewport.width = window.innerWidth;
  viewport.height = window.innerHeight;

  viewport.canvas.width = Math.floor(viewport.width * viewport.dpr);
  viewport.canvas.height = Math.floor(viewport.height * viewport.dpr);
  viewport.ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);

  gyroscope.x = viewport.width / 2;
  gyroscope.y = viewport.height / 2;

  renderScene();
}

const feedbackState = {
  shakeTime: 0,
  shakeIntensity: 0,
  flashAlpha: 0,
  flashColor: "rgba(255, 92, 92, 0.35)",
};

function triggerFeedback(shakeTime, shakeIntensity, flashColor, flashAlpha) {
  feedbackState.shakeTime = shakeTime;
  feedbackState.shakeIntensity = shakeIntensity;
  feedbackState.flashColor = flashColor;
  feedbackState.flashAlpha = flashAlpha;
}

function updateFeedback(dt) {
  if (feedbackState.shakeTime > 0) {
    feedbackState.shakeTime = Math.max(0, feedbackState.shakeTime - dt);
  }
  if (feedbackState.flashAlpha > 0) {
    feedbackState.flashAlpha = Math.max(0, feedbackState.flashAlpha - dt * 1.8);
  }
}

const particleState = {
  bubbles: [],
  sparks: [],
};

function spawnBurstParticles(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 140;
    particleState.sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 2 + Math.random() * 3,
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8,
      color,
    });
  }
}

function updateParticles(dt) {
  // Ambient rising bubbles
  if (particleState.bubbles.length < 28 && Math.random() < 0.25) {
    particleState.bubbles.push({
      x: Math.random() * viewport.width,
      y: viewport.height + 12,
      radius: 2 + Math.random() * 4.5,
      vy: -(35 + Math.random() * 55),
      wobblePhase: Math.random() * Math.PI * 2,
      alpha: 0.2 + Math.random() * 0.35,
    });
  }

  for (let i = particleState.bubbles.length - 1; i >= 0; i--) {
    const b = particleState.bubbles[i];
    b.wobblePhase += dt * 2.5;
    b.x += Math.sin(b.wobblePhase) * 18 * dt;
    b.y += b.vy * dt;
    if (b.y < -15) {
      particleState.bubbles.splice(i, 1);
    }
  }

  // Emit warning sparks when stability is critical
  if (stabilityState.stability < 30 && Math.random() < 0.3) {
    spawnBurstParticles(gyroscope.x, gyroscope.y, "#ff6b6b", 2);
  }

  for (let i = particleState.sparks.length - 1; i >= 0; i--) {
    const sp = particleState.sparks[i];
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vx *= 0.96;
    sp.vy *= 0.96;
    sp.life -= dt;
    if (sp.life <= 0) {
      particleState.sparks.splice(i, 1);
    }
  }
}

function renderParticles() {
  const { ctx } = viewport;
  if (!ctx) return;

  // Render bubbles
  ctx.save();
  for (const b of particleState.bubbles) {
    ctx.strokeStyle = `rgba(180, 240, 255, ${b.alpha})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Render sparkles & impact sparks
  for (const sp of particleState.sparks) {
    ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const soundEngine = {
  ctx: null,
  muted: false,

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return this.ctx;
  },

  playTone(freq, duration = 0.14, type = "sine", volume = 0.12) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  },

  playPearl(isEnergyOrb) {
    this.playTone(isEnergyOrb ? 740 : 587, 0.12, "sine", 0.1);
    setTimeout(() => this.playTone(isEnergyOrb ? 988 : 784, 0.14, "triangle", 0.08), 55);
  },

  playHit() {
    this.playTone(130, 0.22, "sawtooth", 0.14);
  },

  playEnd(isWin) {
    if (isWin) {
      this.playTone(523, 0.12, "triangle", 0.12);
      setTimeout(() => this.playTone(659, 0.12, "triangle", 0.12), 110);
      setTimeout(() => this.playTone(784, 0.22, "triangle", 0.12), 220);
    } else {
      this.playTone(260, 0.18, "sawtooth", 0.12);
      setTimeout(() => this.playTone(165, 0.28, "sawtooth", 0.12), 150);
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    const muteBtn = document.getElementById("muteBtn");
    if (muteBtn) {
      muteBtn.textContent = this.muted ? "Sound: Off" : "Sound: On";
    }
  },
};

function checkCollisions() {
  const hitRadius = gyroscope.radius * 0.78;

  // Pearl & Energy Orb collection
  for (let i = pearlState.items.length - 1; i >= 0; i--) {
    const p = pearlState.items[i];
    const dx = p.x - gyroscope.x;
    const dy = p.y - gyroscope.y;
    const dist = Math.hypot(dx, dy);

    if (dist <= hitRadius + p.radius) {
      scoreState.score += p.points;
      scoreState.pearlsCollected += 1;
      stabilityState.stability = Math.min(
        stabilityState.maxStability,
        stabilityState.stability + p.stabilityBoost
      );
      triggerFeedback(
        0.08,
        2,
        p.isEnergyOrb ? "rgba(72, 229, 255, 0.25)" : "rgba(255, 224, 130, 0.22)",
        0.25
      );
      spawnBurstParticles(p.x, p.y, p.isEnergyOrb ? "#48e5ff" : "#ffe599", 14);
      soundEngine.playPearl(p.isEnergyOrb);
      pearlState.items.splice(i, 1);
    }
  }

  // Obstacle impact
  for (let i = obstacleState.items.length - 1; i >= 0; i--) {
    const obs = obstacleState.items[i];
    const dx = obs.x - gyroscope.x;
    const dy = obs.y - gyroscope.y;
    const dist = Math.hypot(dx, dy);

    if (dist <= hitRadius + obs.radius) {
      gyroscope.angularVelocity += obs.torqueImpulse;
      stabilityState.stability = Math.max(0, stabilityState.stability - 14);
      triggerFeedback(0.28, 9, "rgba(255, 80, 80, 0.45)", 0.45);
      spawnBurstParticles(obs.x, obs.y, "#ff5c5c", 18);
      soundEngine.playHit();
      obstacleState.items.splice(i, 1);
    }
  }
}

function renderScene() {
  const { ctx, width, height } = viewport;
  if (!ctx) return;

  ctx.save();
  if (feedbackState.shakeTime > 0) {
    const sx = (Math.random() - 0.5) * 2 * feedbackState.shakeIntensity;
    const sy = (Math.random() - 0.5) * 2 * feedbackState.shakeIntensity;
    ctx.translate(sx, sy);
  }

  renderOceanBackground();
  renderOceanCurrents();
  renderParticles();
  renderPearls();
  renderObstacles();
  renderStabilityZone();
  renderNautilusGyroscope();
  ctx.restore();

  renderBalanceMeter();

  if (feedbackState.flashAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = feedbackState.flashAlpha;
    ctx.fillStyle = feedbackState.flashColor;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

const scoreState = {
  score: 0,
  pearlsCollected: 0,
};

const pearlState = {
  items: [],
  spawnTimer: 1.2,
  spawnInterval: 2.0,
};

function spawnPearl() {
  const isEnergyOrb = Math.random() < 0.3;
  const radius = isEnergyOrb ? 13 : 10;
  const fromLeft = Math.random() < 0.5;
  const speed = 75 + Math.random() * 55;

  pearlState.items.push({
    x: fromLeft ? -radius - 10 : viewport.width + radius + 10,
    y: viewport.height * (0.25 + Math.random() * 0.5),
    vx: fromLeft ? speed : -speed,
    bobPhase: Math.random() * Math.PI * 2,
    radius,
    isEnergyOrb,
    points: isEnergyOrb ? 25 : 10,
    stabilityBoost: isEnergyOrb ? 18 : 8,
  });
}

function updatePearls(dt) {
  pearlState.spawnTimer -= dt;
  if (pearlState.spawnTimer <= 0) {
    spawnPearl();
    pearlState.spawnTimer = pearlState.spawnInterval * (0.75 + Math.random() * 0.5);
  }

  for (let i = pearlState.items.length - 1; i >= 0; i--) {
    const p = pearlState.items[i];
    p.x += p.vx * dt;
    p.bobPhase += dt * 3;
    p.y += Math.sin(p.bobPhase) * 24 * dt;

    if (p.x < -60 || p.x > viewport.width + 60) {
      pearlState.items.splice(i, 1);
    }
  }
}

function renderPearls() {
  const { ctx } = viewport;
  if (!ctx) return;

  for (const p of pearlState.items) {
    ctx.save();
    ctx.translate(p.x, p.y);

    const glowColor = p.isEnergyOrb ? "rgba(72, 229, 255, 0.75)" : "rgba(255, 240, 200, 0.75)";
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 14;

    const grad = ctx.createRadialGradient(-3, -3, 2, 0, 0, p.radius);
    if (p.isEnergyOrb) {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.5, "#48e5ff");
      grad.addColorStop(1, "#0077b6");
    } else {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.6, "#ffe8cc");
      grad.addColorStop(1, "#d9a441");
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

const currentState = {
  activeTorque: 0,
  targetTorque: 0,
  timer: 2.5,
  gustInterval: 4.5,
  strength: 1.25,
  streaks: [],
};

const obstacleState = {
  items: [],
  spawnTimer: 1.5,
  spawnInterval: 2.4,
  baseSpeed: 125,
};

function updateOceanCurrent(dt) {
  currentState.timer -= dt;
  if (currentState.timer <= 0) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    currentState.targetTorque = dir * currentState.strength * (0.6 + Math.random() * 0.6);
    currentState.timer = currentState.gustInterval * (0.7 + Math.random() * 0.6);
  }

  // Smoothly ease current torque
  currentState.activeTorque += (currentState.targetTorque - currentState.activeTorque) * Math.min(1, dt * 2.5);

  // Maintain ambient current streaks
  if (currentState.streaks.length < 18 && Math.random() < 0.35) {
    const dir = currentState.activeTorque >= 0 ? 1 : -1;
    currentState.streaks.push({
      x: dir > 0 ? -60 : viewport.width + 60,
      y: Math.random() * viewport.height,
      len: 40 + Math.random() * 70,
      speed: (180 + Math.random() * 140) * dir,
      alpha: 0.12 + Math.random() * 0.18,
    });
  }

  for (let i = currentState.streaks.length - 1; i >= 0; i--) {
    const s = currentState.streaks[i];
    s.x += s.speed * dt;
    if (s.x < -120 || s.x > viewport.width + 120) {
      currentState.streaks.splice(i, 1);
    }
  }
}

function renderOceanCurrents() {
  const { ctx } = viewport;
  if (!ctx) return;

  ctx.save();
  ctx.lineCap = "round";
  for (const s of currentState.streaks) {
    ctx.strokeStyle = `rgba(130, 225, 255, ${s.alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + s.len, s.y);
    ctx.stroke();
  }
  ctx.restore();
}

function spawnObstacle() {
  const fromLeft = Math.random() < 0.5;
  const radius = 16 + Math.random() * 14;
  const speed = obstacleState.baseSpeed * (0.85 + Math.random() * 0.45);
  obstacleState.items.push({
    x: fromLeft ? -radius - 10 : viewport.width + radius + 10,
    y: viewport.height * (0.2 + Math.random() * 0.6),
    vx: fromLeft ? speed : -speed,
    vy: (Math.random() - 0.5) * 35,
    radius,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 2.2,
    torqueImpulse: (fromLeft ? 1 : -1) * 1.4,
  });
}

function updateObstacles(dt) {
  obstacleState.spawnTimer -= dt;
  if (obstacleState.spawnTimer <= 0) {
    spawnObstacle();
    obstacleState.spawnTimer = obstacleState.spawnInterval * (0.75 + Math.random() * 0.5);
  }

  for (let i = obstacleState.items.length - 1; i >= 0; i--) {
    const obs = obstacleState.items[i];
    obs.x += obs.vx * dt;
    obs.y += obs.vy * dt;
    obs.rotation += obs.rotSpeed * dt;

    if (obs.x < -80 || obs.x > viewport.width + 80 || obs.y < -80 || obs.y > viewport.height + 80) {
      obstacleState.items.splice(i, 1);
    }
  }
}

function renderObstacles() {
  const { ctx } = viewport;
  if (!ctx) return;

  for (const obs of obstacleState.items) {
    ctx.save();
    ctx.translate(obs.x, obs.y);
    ctx.rotate(obs.rotation);

    // Sea mine / jagged rock body
    ctx.fillStyle = "#2b3d4f";
    ctx.strokeStyle = "#ff7b7b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, obs.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spikes
    for (let s = 0; s < 6; s++) {
      const a = (s * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * obs.radius, Math.sin(a) * obs.radius);
      ctx.lineTo(Math.cos(a) * (obs.radius + 6), Math.sin(a) * (obs.radius + 6));
      ctx.stroke();
    }
    ctx.restore();
  }
}

const stabilityState = {
  stability: 100,
  maxStability: 100,
  safeAngle: 0.42,
  drainRate: 24,
  recoverRate: 10,
  inSafeZone: true,
};

function updateStability(dt) {
  const absTilt = Math.abs(gyroscope.tiltAngle);
  stabilityState.inSafeZone = absTilt <= stabilityState.safeAngle;

  if (stabilityState.inSafeZone) {
    stabilityState.stability = Math.min(
      stabilityState.maxStability,
      stabilityState.stability + stabilityState.recoverRate * dt
    );
  } else {
    const excessRatio = (absTilt - stabilityState.safeAngle) / Math.max(0.1, gyroscope.maxTiltAngle - stabilityState.safeAngle);
    const drain = stabilityState.drainRate * (0.6 + excessRatio * 1.2);
    stabilityState.stability = Math.max(0, stabilityState.stability - drain * dt);
  }
}

function renderStabilityZone() {
  const { ctx } = viewport;
  if (!ctx) return;

  const { x, y, radius, tiltAngle } = gyroscope;
  const arcRadius = radius + 24;
  const topAngle = -Math.PI / 2;

  ctx.save();
  ctx.translate(x, y);

  // Background full gimbal arc
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, arcRadius, topAngle - gyroscope.maxTiltAngle, topAngle + gyroscope.maxTiltAngle);
  ctx.stroke();

  // Safe stability zone arc
  ctx.strokeStyle = stabilityState.inSafeZone
    ? "rgba(72, 229, 255, 0.85)"
    : "rgba(255, 107, 107, 0.85)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, arcRadius, topAngle - stabilityState.safeAngle, topAngle + stabilityState.safeAngle);
  ctx.stroke();

  // Tilt pointer needle
  const needleAngle = topAngle + tiltAngle;
  ctx.strokeStyle = stabilityState.inSafeZone ? "#8effc1" : "#ff6b6b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(Math.cos(needleAngle) * (arcRadius - 10), Math.sin(needleAngle) * (arcRadius - 10));
  ctx.lineTo(Math.cos(needleAngle) * (arcRadius + 10), Math.sin(needleAngle) * (arcRadius + 10));
  ctx.stroke();

  ctx.restore();
}

function renderBalanceMeter() {
  const { ctx, width } = viewport;
  if (!ctx) return;

  const barWidth = Math.min(260, width * 0.6);
  const barHeight = 12;
  const x = (width - barWidth) / 2;
  const y = 24;
  const ratio = stabilityState.stability / stabilityState.maxStability;

  ctx.save();
  ctx.fillStyle = "rgba(2, 13, 24, 0.7)";
  ctx.strokeStyle = "rgba(120, 220, 255, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, barWidth, barHeight, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = ratio > 0.5 ? "#48e5ff" : ratio > 0.25 ? "#ffd166" : "#ff5c5c";
  if (ratio > 0) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(4, (barWidth - 4) * ratio), barHeight - 4, 4);
    ctx.fill();
  }
  ctx.restore();
}

function renderNautilusGyroscope() {
  const { ctx } = viewport;
  if (!ctx) return;

  const { x, y, radius, tiltAngle, outerRingAngle, innerRingAngle } = gyroscope;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tiltAngle);

  // Outer brass gimbal ring
  ctx.save();
  ctx.rotate(outerRingAngle);
  ctx.strokeStyle = "#d9a441";
  ctx.lineWidth = 6;
  ctx.shadowColor = "rgba(217, 164, 65, 0.45)";
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Cardinal degree ticks on outer ring
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#ffe599";
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const innerR = i % 3 === 0 ? radius - 10 : radius - 6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.stroke();
  }
  ctx.restore();

  // Inner bioluminescent cyan gimbal ring
  ctx.save();
  ctx.rotate(innerRingAngle);
  ctx.strokeStyle = "#48e5ff";
  ctx.lineWidth = 4;
  ctx.shadowColor = "rgba(72, 229, 255, 0.5)";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.78, radius * 0.62, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Central Nautilus shell body
  const shellRadius = radius * 0.48;
  const shellGrad = ctx.createRadialGradient(-8, -8, 4, 0, 0, shellRadius);
  shellGrad.addColorStop(0, "#fff2d6");
  shellGrad.addColorStop(0.55, "#e09f5a");
  shellGrad.addColorStop(1, "#7c3f1d");

  ctx.fillStyle = shellGrad;
  ctx.beginPath();
  ctx.arc(0, 0, shellRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#ffd9a0";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Nautilus spiral chambers
  ctx.strokeStyle = "rgba(70, 28, 10, 0.7)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let t = 0; t <= Math.PI * 4.2; t += 0.15) {
    const r = (t / (Math.PI * 4.2)) * (shellRadius * 0.88);
    const sx = Math.cos(t) * r;
    const sy = Math.sin(t) * r;
    if (t === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // Center gyroscope pivot core
  ctx.fillStyle = "#48e5ff";
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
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

const inputState = {
  left: false,
  right: false,
  pointerActive: false,
  pointerSteer: 0,
  torqueStrength: 3.4,
};

function setupControls(canvas) {
  window.addEventListener("keydown", (event) => {
    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      inputState.left = true;
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      inputState.right = true;
    }
  });

  window.addEventListener("keyup", (event) => {
    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      inputState.left = false;
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      inputState.right = false;
    }
  });

  const updatePointerSteer = (clientX) => {
    const centerX = viewport.width / 2 || 1;
    const normalized = (clientX - centerX) / centerX;
    inputState.pointerSteer = Math.max(-1, Math.min(1, normalized));
  };

  canvas.addEventListener("pointerdown", (event) => {
    inputState.pointerActive = true;
    updatePointerSteer(event.clientX);
  });

  window.addEventListener("pointermove", (event) => {
    if (!inputState.pointerActive) return;
    updatePointerSteer(event.clientX);
  });

  const releasePointer = () => {
    inputState.pointerActive = false;
    inputState.pointerSteer = 0;
  };

  window.addEventListener("pointerup", releasePointer);
  window.addEventListener("pointercancel", releasePointer);
}

function getPlayerControlTorque() {
  let steer = 0;
  if (inputState.left) steer -= 1;
  if (inputState.right) steer += 1;
  if (inputState.pointerActive && steer === 0) {
    steer = inputState.pointerSteer;
  }
  return steer * inputState.torqueStrength;
}

const gameLoopState = {
  rafId: null,
  lastTimestamp: 0,
  maxDt: 0.05,
};

function updateGame(dt) {
  if (gameState.status !== "playing") return;

  gameState.elapsedTime += dt;
  updateOceanCurrent(dt);
  updatePearls(dt);
  updateObstacles(dt);
  checkCollisions();
  updateParticles(dt);
  updateFeedback(dt);
  const playerTorque = getPlayerControlTorque();
  updateGyroscopePhysics(dt, playerTorque + currentState.activeTorque);
  updateStability(dt);
  updateHud();

  if (stabilityState.stability <= 0) {
    endGame(false);
  } else if (gameState.elapsedTime >= gameState.targetTime) {
    endGame(true);
  }
}

function gameLoop(timestamp) {
  if (!gameLoopState.lastTimestamp) {
    gameLoopState.lastTimestamp = timestamp;
  }

  const rawDt = (timestamp - gameLoopState.lastTimestamp) / 1000;
  const dt = Math.min(Math.max(rawDt, 0), gameLoopState.maxDt);
  gameLoopState.lastTimestamp = timestamp;

  updateGame(dt);
  renderScene();

  gameLoopState.rafId = window.requestAnimationFrame(gameLoop);
}

function startGameLoop() {
  if (gameLoopState.rafId !== null) {
    window.cancelAnimationFrame(gameLoopState.rafId);
  }
  gameLoopState.lastTimestamp = 0;
  gameLoopState.rafId = window.requestAnimationFrame(gameLoop);
}

const hudElements = {
  container: null,
  level: null,
  score: null,
  stability: null,
  time: null,
  tilt: null,
};

function setupHud() {
  hudElements.container = document.getElementById("hud");
  hudElements.level = document.getElementById("hudLevel");
  hudElements.score = document.getElementById("hudScore");
  hudElements.stability = document.getElementById("hudStability");
  hudElements.time = document.getElementById("hudTime");
  hudElements.tilt = document.getElementById("hudTilt");
}

function updateHud() {
  if (!hudElements.container) return;

  const cfg = LEVELS[gameState.currentLevelKey] || LEVELS.easy;
  const tiltDeg = Math.round((gyroscope.tiltAngle * 180) / Math.PI);

  if (hudElements.level) {
    hudElements.level.textContent = cfg.label;
    hudElements.level.style.color = cfg.colorAccent;
  }
  if (hudElements.score) hudElements.score.textContent = String(scoreState.score);
  if (hudElements.stability) {
    hudElements.stability.textContent = `${Math.round(stabilityState.stability)}%`;
  }
  if (hudElements.time) {
    hudElements.time.textContent = `${gameState.elapsedTime.toFixed(1)} / ${gameState.targetTime}s`;
  }
  if (hudElements.tilt) hudElements.tilt.textContent = `${tiltDeg}°`;
}

function startLevel(levelKey) {
  applyLevelConfig(levelKey);
  gameState.status = "playing";
  const menuOverlay = document.getElementById("menuOverlay");
  const endOverlay = document.getElementById("endOverlay");
  if (menuOverlay) menuOverlay.classList.add("hidden");
  if (endOverlay) endOverlay.classList.add("hidden");
  if (hudElements.container) hudElements.container.classList.remove("hidden");
  updateHud();
}

const HIGH_SCORE_KEY = "nautilus_gyroscope_highscores_v1";

function loadHighScores() {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_KEY);
    return raw ? JSON.parse(raw) : { easy: 0, medium: 0, hard: 0 };
  } catch {
    return { easy: 0, medium: 0, hard: 0 };
  }
}

function saveHighScore(levelKey, score) {
  const scores = loadHighScores();
  const prev = scores[levelKey] || 0;
  if (score > prev) {
    scores[levelKey] = score;
    try {
      window.localStorage.setItem(HIGH_SCORE_KEY, JSON.stringify(scores));
    } catch {
      // Ignore storage quota errors
    }
  }
  return Math.max(prev, score);
}

function refreshMenuBestScores() {
  const scores = loadHighScores();
  document.querySelectorAll(".level-best[data-best]").forEach((el) => {
    const key = el.dataset.best;
    el.textContent = `Best: ${scores[key] || 0}`;
  });
}

function endGame(isWin) {
  gameState.status = isWin ? "won" : "lost";
  soundEngine.playEnd(isWin);
  const cfg = LEVELS[gameState.currentLevelKey] || LEVELS.easy;
  const bestScore = saveHighScore(cfg.key, scoreState.score);
  refreshMenuBestScores();
  const endOverlay = document.getElementById("endOverlay");
  const endEyebrow = document.getElementById("endEyebrow");
  const endTitle = document.getElementById("endTitle");
  const endSummary = document.getElementById("endSummary");
  const endStats = document.getElementById("endStats");

  if (endEyebrow) {
    endEyebrow.textContent = isWin ? `${cfg.label} Cleared` : `${cfg.label} Failed`;
  }
  if (endTitle) {
    endTitle.textContent = isWin ? "Level Complete!" : "Gyroscope Destabilized";
  }
  if (endSummary) {
    endSummary.textContent = isWin
      ? `You stabilized the Nautilus through ${cfg.badge} for ${cfg.targetTime}s.`
      : "Stability dropped to 0%. Keep the needle inside the safe arc!";
  }
  if (endStats) {
    endStats.innerHTML = `
      <span>Score: <strong>${scoreState.score}</strong></span>
      <span>Best: <strong>${bestScore}</strong></span>
      <span>Pearls: <strong>${scoreState.pearlsCollected}</strong></span>
      <span>Time: <strong>${Math.min(gameState.elapsedTime, cfg.targetTime).toFixed(1)}s</strong></span>
    `;
  }
  if (endOverlay) endOverlay.classList.remove("hidden");
}

function togglePause() {
  if (gameState.status === "playing") {
    gameState.status = "paused";
    const pauseOverlay = document.getElementById("pauseOverlay");
    if (pauseOverlay) pauseOverlay.classList.remove("hidden");
  } else if (gameState.status === "paused") {
    resumeGame();
  }
}

function resumeGame() {
  if (gameState.status !== "paused") return;
  gameState.status = "playing";
  gameLoopState.lastTimestamp = 0;
  const pauseOverlay = document.getElementById("pauseOverlay");
  if (pauseOverlay) pauseOverlay.classList.add("hidden");
}

function restartCurrentLevel() {
  const pauseOverlay = document.getElementById("pauseOverlay");
  if (pauseOverlay) pauseOverlay.classList.add("hidden");
  startLevel(gameState.currentLevelKey);
}

function returnToMenu() {
  gameState.status = "menu";
  const pauseOverlay = document.getElementById("pauseOverlay");
  const endOverlay = document.getElementById("endOverlay");
  const menuOverlay = document.getElementById("menuOverlay");
  if (pauseOverlay) pauseOverlay.classList.add("hidden");
  if (endOverlay) endOverlay.classList.add("hidden");
  if (hudElements.container) hudElements.container.classList.add("hidden");
  refreshMenuBestScores();
  if (menuOverlay) menuOverlay.classList.remove("hidden");
}

function setupMenu() {
  const buttons = document.querySelectorAll(".level-btn[data-level]");
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      startLevel(btn.dataset.level);
    });
  });

  const muteBtn = document.getElementById("muteBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const restartBtn = document.getElementById("restartBtn");
  const pauseMenuBtn = document.getElementById("pauseMenuBtn");
  const retryBtn = document.getElementById("retryBtn");
  const endMenuBtn = document.getElementById("endMenuBtn");

  if (muteBtn) muteBtn.addEventListener("click", () => soundEngine.toggleMute());
  if (pauseBtn) pauseBtn.addEventListener("click", togglePause);
  if (resumeBtn) resumeBtn.addEventListener("click", resumeGame);
  if (restartBtn) restartBtn.addEventListener("click", restartCurrentLevel);
  if (pauseMenuBtn) pauseMenuBtn.addEventListener("click", returnToMenu);
  if (retryBtn) retryBtn.addEventListener("click", restartCurrentLevel);
  if (endMenuBtn) endMenuBtn.addEventListener("click", returnToMenu);

  window.addEventListener("keydown", (event) => {
    if (event.code === "KeyP" || event.code === "Escape") {
      if (gameState.status === "playing" || gameState.status === "paused") {
        togglePause();
      }
    }
  });
}

window.addEventListener("DOMContentLoaded", () => {
  viewport.canvas = document.getElementById("gameCanvas");
  viewport.ctx = viewport.canvas.getContext("2d");

  resizeCanvas();
  setupControls(viewport.canvas);
  setupHud();
  setupMenu();
  refreshMenuBestScores();
  applyLevelConfig("easy");
  window.addEventListener("resize", resizeCanvas);
  startGameLoop();
});
