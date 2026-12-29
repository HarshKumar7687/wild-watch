/**
 * Built-in Zero-Hardware Procedural Wildlife Simulation Engine.
 * Produces rich 30fps animated HTML5 Canvas scenes for 6 enclosure biomes
 * (tiger, elephant, rhino, wolf, aviary, marsh) + Drone patrol sweeping mode,
 * outputting both a visual canvas (day/night) and a calibrated thermal heat map.
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const PRESET_THEMES = {
  tiger: {
    base: '#3b4a2e',
    accent: '#4d5c38',
    soil: '#7c6244',
    water: '#1e4249',
    foliage: ['#20321d', '#2b4024', '#182817'],
    rock: '#59554c',
    bodyColor: '#c9782e',
    stripeColor: '#1f150c',
    animalScale: 1.0,
    speed: 0.72,
    heatBase: 0.88,
  },
  elephant: {
    base: '#4e6338',
    accent: '#617444',
    soil: '#8a7456',
    water: '#2b555a',
    foliage: ['#2d4623', '#38552a', '#243a1d'],
    rock: '#68675f',
    bodyColor: '#5c5b57',
    stripeColor: '#3f3f3c',
    animalScale: 1.38,
    speed: 0.34,
    heatBase: 0.84,
  },
  rhino: {
    base: '#545f39',
    accent: '#667144',
    soil: '#6d5e48',
    water: '#284546',
    foliage: ['#2f4222', '#3c4e29', '#24341b'],
    rock: '#5e5b53',
    bodyColor: '#545650',
    stripeColor: '#383a36',
    animalScale: 1.24,
    speed: 0.38,
    heatBase: 0.85,
  },
  wolf: {
    base: '#313d32',
    accent: '#3e4d3e',
    soil: '#5b564a',
    water: '#1c343d',
    foliage: ['#1c2b21', '#243528', '#152019'],
    rock: '#4f5452',
    bodyColor: '#7b7c74',
    stripeColor: '#41433e',
    animalScale: 0.82,
    speed: 0.95,
    heatBase: 0.87,
  },
  aviary: {
    base: '#456a41',
    accent: '#547b49',
    soil: '#968262',
    water: '#2b7078',
    foliage: ['#29532b', '#366835', '#214424'],
    rock: '#787b74',
    bodyColor: '#1f7a8c',
    stripeColor: '#e9c46a',
    animalScale: 0.48,
    speed: 1.25,
    heatBase: 0.83,
  },
  marsh: {
    base: '#2b4739',
    accent: '#355442',
    soil: '#6c6648',
    water: '#193b3b',
    foliage: ['#1b3729', '#224432', '#162d22'],
    rock: '#4c5247',
    bodyColor: '#3d5133',
    stripeColor: '#1f2b1a',
    animalScale: 1.15,
    speed: 0.32,
    heatBase: 0.78,
  },
};

export function createWildlifeSimulation({
  cameraCode = 'CAM-01',
  preset = 'tiger',
  animalCount = 2,
  isDrone = false,
  width = 480,
  height = 270,
}) {
  const theme = PRESET_THEMES[preset] || PRESET_THEMES.tiger;
  const rng = mulberry32(hashString(`${cameraCode}:${preset}`));

  const worldW = isDrone ? Math.round(width * 1.48) : width;
  const worldH = isDrone ? Math.round(height * 1.42) : height;

  // Offscreen static world terrain layers for high FPS
  const terrainVisual = document.createElement('canvas');
  terrainVisual.width = worldW;
  terrainVisual.height = worldH;
  const tvCtx = terrainVisual.getContext('2d');

  const terrainHeat = document.createElement('canvas');
  terrainHeat.width = worldW;
  terrainHeat.height = worldH;
  const thCtx = terrainHeat.getContext('2d');

  // Dynamic visual & heat viewport canvases (sized to display pipeline)
  const visualCanvas = document.createElement('canvas');
  visualCanvas.width = width;
  visualCanvas.height = height;
  const vCtx = visualCanvas.getContext('2d');

  const heatCanvas = document.createElement('canvas');
  heatCanvas.width = width;
  heatCanvas.height = height;
  const hCtx = heatCanvas.getContext('2d');

  // Generate landscape props
  const waterBlob = {
    cx: worldW * (0.28 + rng() * 0.44),
    cy: worldH * (0.34 + rng() * 0.34),
    rx: preset === 'marsh' ? worldW * 0.42 : worldW * (0.12 + rng() * 0.08),
    ry: preset === 'marsh' ? worldH * 0.19 : worldH * (0.09 + rng() * 0.06),
    angle: (rng() - 0.5) * 0.7,
  };

  const rocks = Array.from({ length: preset === 'wolf' || preset === 'tiger' ? 9 : 5 }, () => ({
    x: rng() * worldW,
    y: rng() * worldH,
    r: 8 + rng() * 14,
    rot: rng() * Math.PI,
  }));

  const foliage = Array.from({ length: preset === 'aviary' ? 18 : 26 }, () => {
    const edgeBias = rng() < 0.72;
    let x = rng() * worldW;
    let y = rng() * worldH;
    if (edgeBias) {
      const side = Math.floor(rng() * 4);
      if (side === 0) y = rng() * worldH * 0.22;
      if (side === 1) y = worldH * (0.78 + rng() * 0.22);
      if (side === 2) x = rng() * worldW * 0.18;
      if (side === 3) x = worldW * (0.82 + rng() * 0.18);
    }
    return {
      x,
      y,
      r: 14 + rng() * 24,
      color: theme.foliage[Math.floor(rng() * theme.foliage.length)],
      phase: rng() * Math.PI * 2,
    };
  });

  // Paint static terrain visual & calibrated thermal base
  paintStaticTerrain(tvCtx, thCtx, worldW, worldH, preset, theme, waterBlob, rocks, rng);

  // Ambient fireflies / dust particles
  const particles = Array.from({ length: 16 }, () => ({
    x: rng() * worldW,
    y: rng() * worldH,
    speed: 0.15 + rng() * 0.35,
    phase: rng() * Math.PI * 2,
  }));

  // Spawn animal entities
  const count = Math.max(1, Math.min(14, Number(animalCount) || 2));
  const animals = Array.from({ length: count }, (_, idx) => {
    const angle = rng() * Math.PI * 2;
    const speed = theme.speed * (0.7 + rng() * 0.65);
    return {
      id: idx,
      x: worldW * (0.2 + rng() * 0.6),
      y: worldH * (0.22 + rng() * 0.56),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      targetAngle: angle,
      turnTimer: 1.5 + rng() * 3.5,
      phase: rng() * Math.PI * 2,
      size: (9.5 + rng() * 2.5) * theme.animalScale * (idx === count - 1 && preset === 'elephant' ? 0.72 : 1),
      heat: Math.min(0.96, theme.heatBase + (rng() - 0.5) * 0.09),
      pauseTimer: 0,
      color:
        preset === 'aviary'
          ? ['#0d9488', '#2563eb', '#d97706', '#059669'][idx % 4]
          : theme.bodyColor,
      wingFlap: preset === 'aviary' && idx % 3 === 0,
    };
  });

  return {
    visualCanvas,
    heatCanvas,
    step({ timeSec, dtSec, lightingMode = 'day', anomalous = false }) {
      const dt = Math.min(0.06, Math.max(0.008, dtSec));

      // Update roaming animal positions
      for (let i = 0; i < animals.length; i += 1) {
        const a = animals[i];
        const isAnomalousActor = anomalous && i === 0;
        a.phase += dt * (isAnomalousActor ? 2.1 : 4.6 + theme.speed * 2.8);

        if (isAnomalousActor) {
          // Sluggish pacing / tight circling distress pattern
          a.targetAngle += dt * 1.15;
          a.vx += (Math.cos(a.targetAngle) * 0.24 - a.vx) * dt * 2.2;
          a.vy += (Math.sin(a.targetAngle) * 0.24 - a.vy) * dt * 2.2;
          a.x += a.vx * dt * 26;
          a.y += a.vy * dt * 26;
        } else if (a.pauseTimer > 0) {
          a.pauseTimer -= dt;
          a.vx *= 0.94;
          a.vy *= 0.94;
        } else {
          a.turnTimer -= dt;
          if (a.turnTimer <= 0) {
            a.turnTimer = 1.6 + Math.sin(timeSec + i * 2.1) * 0.8 + 1.2;
            a.targetAngle += Math.sin(timeSec * 1.7 + i * 4.3) * 1.15;
            if (Math.sin(timeSec * 0.7 + i * 3.1) > 0.86 && preset !== 'aviary') {
              a.pauseTimer = 0.8 + Math.abs(Math.sin(i + timeSec)) * 1.2;
            }
          }

          // Soft enclosure margin steering
          const marginX = worldW * 0.14;
          const marginY = worldH * 0.16;
          if (a.x < marginX) a.targetAngle = 0;
          if (a.x > worldW - marginX) a.targetAngle = Math.PI;
          if (a.y < marginY) a.targetAngle = Math.PI / 2;
          if (a.y > worldH - marginY) a.targetAngle = -Math.PI / 2;

          // Subtle herding for elephants / wolves
          if ((preset === 'elephant' || preset === 'wolf') && i > 0) {
            const lead = animals[0];
            const dx = lead.x - a.x;
            const dy = lead.y - a.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 78) {
              a.targetAngle = Math.atan2(dy, dx);
            }
          }

          const desiredSpeed = theme.speed * (preset === 'aviary' && a.wingFlap ? 1.6 : 1.0);
          a.vx += (Math.cos(a.targetAngle) * desiredSpeed - a.vx) * dt * 2.4;
          a.vy += (Math.sin(a.targetAngle) * desiredSpeed - a.vy) * dt * 2.4;

          a.x += a.vx * dt * 36;
          a.y += a.vy * dt * 36;
        }

        // Clamp inside world
        a.x = Math.max(24, Math.min(worldW - 24, a.x));
        a.y = Math.max(24, Math.min(worldH - 24, a.y));
      }

      // Compute viewport camera pan (drone slowly patrols around the world)
      let camX = 0;
      let camY = 0;
      if (isDrone) {
        camX = (worldW - width) * (0.5 + 0.42 * Math.sin(timeSec * 0.22));
        camY = (worldH - height) * (0.5 + 0.42 * Math.cos(timeSec * 0.16));
      }

      // 1. Draw Visual Canvas
      vCtx.save();
      vCtx.clearRect(0, 0, width, height);
      vCtx.translate(-camX, -camY);
      vCtx.drawImage(terrainVisual, 0, 0);

      // Gentle water shimmer
      drawWaterRipple(vCtx, waterBlob, timeSec);

      // Draw animals
      const projectedEntities = [];
      for (let i = 0; i < animals.length; i += 1) {
        const a = animals[i];
        const isAnom = anomalous && i === 0;
        drawAnimalVisual(vCtx, a, preset, theme, timeSec, isAnom);
        projectedEntities.push({
          x: a.x - camX,
          y: a.y - camY,
          radius: a.size,
          heat: isAnom ? 0.99 : a.heat,
          anomalous: isAnom,
        });
      }

      // Foreground swaying canopy foliage
      for (const bush of foliage) {
        const swayX = Math.sin(timeSec * 0.9 + bush.phase) * 1.6;
        const swayY = Math.cos(timeSec * 0.7 + bush.phase) * 1.1;
        vCtx.fillStyle = 'rgba(0,0,0,0.22)';
        vCtx.beginPath();
        vCtx.arc(bush.x + 4 + swayX, bush.y + 4 + swayY, bush.r * 0.95, 0, Math.PI * 2);
        vCtx.fill();

        vCtx.fillStyle = bush.color;
        vCtx.beginPath();
        vCtx.arc(bush.x + swayX, bush.y + swayY, bush.r, 0, Math.PI * 2);
        vCtx.fill();
        vCtx.fillStyle = 'rgba(130, 175, 110, 0.08)';
        vCtx.beginPath();
        vCtx.arc(bush.x - bush.r * 0.25 + swayX, bush.y - bush.r * 0.25 + swayY, bush.r * 0.55, 0, Math.PI * 2);
        vCtx.fill();
      }

      // Aviary dome delicate hex mesh overlay
      if (preset === 'aviary') {
        vCtx.strokeStyle = 'rgba(215, 232, 224, 0.14)';
        vCtx.lineWidth = 0.8;
        const step = 36;
        for (let y = 0; y < worldH; y += step) {
          vCtx.beginPath();
          vCtx.moveTo(0, y);
          vCtx.lineTo(worldW, y);
          vCtx.stroke();
        }
        for (let x = 0; x < worldW; x += step) {
          vCtx.beginPath();
          vCtx.moveTo(x, 0);
          vCtx.lineTo(x, worldH);
          vCtx.stroke();
        }
      }

      vCtx.restore();

      // Night lighting pass — makes normal night vision authentically dark so Thermal pops!
      if (lightingMode === 'night') {
        vCtx.save();
        vCtx.fillStyle = 'rgba(3, 6, 10, 0.86)';
        vCtx.fillRect(0, 0, width, height);

        // Faint moonlight radial halo
        const moonGrad = vCtx.createRadialGradient(
          width * 0.72,
          height * 0.22,
          12,
          width * 0.72,
          height * 0.22,
          width * 0.65
        );
        moonGrad.addColorStop(0, 'rgba(120, 155, 185, 0.14)');
        moonGrad.addColorStop(1, 'rgba(4, 7, 12, 0.0)');
        vCtx.fillStyle = moonGrad;
        vCtx.fillRect(0, 0, width, height);

        // Drone night searchlight cone sweeping gently
        if (isDrone) {
          const beamX = width * (0.5 + 0.26 * Math.sin(timeSec * 0.85));
          const beamY = height * (0.52 + 0.2 * Math.cos(timeSec * 0.6));
          const spot = vCtx.createRadialGradient(beamX, beamY, 6, beamX, beamY, 96);
          spot.addColorStop(0, 'rgba(218, 240, 232, 0.28)');
          spot.addColorStop(0.5, 'rgba(148, 200, 196, 0.10)');
          spot.addColorStop(1, 'rgba(0,0,0,0)');
          vCtx.globalCompositeOperation = 'lighter';
          vCtx.fillStyle = spot;
          vCtx.beginPath();
          vCtx.arc(beamX, beamY, 96, 0, Math.PI * 2);
          vCtx.fill();
        }

        // Subtle fireflies at night
        vCtx.globalCompositeOperation = 'lighter';
        for (const p of particles) {
          const px = ((p.x - camX) + Math.sin(timeSec * p.speed + p.phase) * 14 + width) % width;
          const py = ((p.y - camY) + Math.cos(timeSec * p.speed * 0.8 + p.phase) * 10 + height) % height;
          const glow = 0.2 + 0.28 * Math.sin(timeSec * 2.2 + p.phase);
          if (glow > 0.26) {
            vCtx.fillStyle = `rgba(170, 225, 185, ${glow * 0.45})`;
            vCtx.beginPath();
            vCtx.arc(px, py, 1.3, 0, Math.PI * 2);
            vCtx.fill();
          }
        }
        vCtx.restore();
      } else {
        // Subtle sunlit vignette
        const vig = vCtx.createRadialGradient(
          width / 2,
          height / 2,
          width * 0.28,
          width / 2,
          height / 2,
          width * 0.72
        );
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(10,16,12,0.28)');
        vCtx.fillStyle = vig;
        vCtx.fillRect(0, 0, width, height);
      }

      // Drone subtle crosshair reticle
      if (isDrone) {
        drawDroneReticle(vCtx, width, height, lightingMode);
      }

      // 2. Draw Calibrated Thermal Heat Canvas
      hCtx.save();
      hCtx.clearRect(0, 0, width, height);
      hCtx.translate(-camX, -camY);
      hCtx.drawImage(terrainHeat, 0, 0);

      for (let i = 0; i < animals.length; i += 1) {
        const a = animals[i];
        const isAnom = anomalous && i === 0;
        drawAnimalHeat(hCtx, a, preset, isAnom);
      }

      // Slightly cooler canopy shadows over animals only mildly attenuating heat
      for (const bush of foliage) {
        const swayX = Math.sin(timeSec * 0.9 + bush.phase) * 1.6;
        const swayY = Math.cos(timeSec * 0.7 + bush.phase) * 1.1;
        hCtx.fillStyle = 'rgba(28, 28, 28, 0.22)';
        hCtx.beginPath();
        hCtx.arc(bush.x + swayX, bush.y + swayY, bush.r * 0.9, 0, Math.PI * 2);
        hCtx.fill();
      }
      hCtx.restore();

      return {
        visualCanvas,
        heatCanvas,
        entities: projectedEntities,
        droneOffset: isDrone
          ? {
              headingDeg: Math.round(((Math.sin(timeSec * 0.22) * 38 + 180) % 360)),
              panX: Math.round(camX),
              panY: Math.round(camY),
            }
          : null,
      };
    },
  };
}

function paintStaticTerrain(vCtx, hCtx, w, h, preset, theme, waterBlob, rocks, rng) {
  // Visual base
  vCtx.fillStyle = theme.base;
  vCtx.fillRect(0, 0, w, h);

  // Heat base (ambient ground ~48–62)
  hCtx.fillStyle = '#363636';
  hCtx.fillRect(0, 0, w, h);

  // Organic grass/soil patches
  for (let i = 0; i < 22; i += 1) {
    const px = rng() * w;
    const py = rng() * h;
    const rx = 28 + rng() * 54;
    const ry = 18 + rng() * 36;
    const ang = rng() * Math.PI;
    const isSoil = i % 3 === 0;

    vCtx.fillStyle = isSoil ? theme.soil : theme.accent;
    vCtx.globalAlpha = isSoil ? 0.36 : 0.42;
    vCtx.beginPath();
    vCtx.ellipse(px, py, rx, ry, ang, 0, Math.PI * 2);
    vCtx.fill();

    // Soil holds slightly more residual heat than shade grass
    hCtx.fillStyle = isSoil ? '#565656' : '#3d3d3d';
    hCtx.globalAlpha = 0.5;
    hCtx.beginPath();
    hCtx.ellipse(px, py, rx, ry, ang, 0, Math.PI * 2);
    hCtx.fill();
  }
  vCtx.globalAlpha = 1;
  hCtx.globalAlpha = 1;

  // Winding dirt trail
  vCtx.strokeStyle = theme.soil;
  vCtx.globalAlpha = 0.32;
  vCtx.lineWidth = preset === 'elephant' ? 28 : 16;
  vCtx.lineCap = 'round';
  vCtx.beginPath();
  vCtx.moveTo(0, h * 0.65);
  vCtx.bezierCurveTo(w * 0.35, h * 0.35, w * 0.65, h * 0.78, w, h * 0.42);
  vCtx.stroke();
  vCtx.globalAlpha = 1;

  // Water body (cool signature on thermal)
  vCtx.save();
  vCtx.translate(waterBlob.cx, waterBlob.cy);
  vCtx.rotate(waterBlob.angle);
  vCtx.fillStyle = theme.soil;
  vCtx.globalAlpha = 0.55;
  vCtx.beginPath();
  vCtx.ellipse(0, 0, waterBlob.rx + 8, waterBlob.ry + 6, 0, 0, Math.PI * 2);
  vCtx.fill();
  vCtx.globalAlpha = 1;
  vCtx.fillStyle = theme.water;
  vCtx.beginPath();
  vCtx.ellipse(0, 0, waterBlob.rx, waterBlob.ry, 0, 0, Math.PI * 2);
  vCtx.fill();
  vCtx.restore();

  hCtx.save();
  hCtx.translate(waterBlob.cx, waterBlob.cy);
  hCtx.rotate(waterBlob.angle);
  hCtx.fillStyle = '#181818';
  hCtx.beginPath();
  hCtx.ellipse(0, 0, waterBlob.rx, waterBlob.ry, 0, 0, Math.PI * 2);
  hCtx.fill();
  hCtx.restore();

  // Sandstone / granite boulders (moderately warm thermal mass)
  for (const rock of rocks) {
    vCtx.save();
    vCtx.translate(rock.x, rock.y);
    vCtx.rotate(rock.rot);
    vCtx.fillStyle = 'rgba(0,0,0,0.24)';
    vCtx.beginPath();
    vCtx.ellipse(3, 3, rock.r * 1.15, rock.r * 0.85, 0, 0, Math.PI * 2);
    vCtx.fill();
    vCtx.fillStyle = theme.rock;
    vCtx.beginPath();
    vCtx.ellipse(0, 0, rock.r * 1.1, rock.r * 0.8, 0, 0, Math.PI * 2);
    vCtx.fill();
    vCtx.fillStyle = 'rgba(255,255,255,0.08)';
    vCtx.beginPath();
    vCtx.ellipse(-rock.r * 0.25, -rock.r * 0.25, rock.r * 0.45, rock.r * 0.3, 0, 0, Math.PI * 2);
    vCtx.fill();
    vCtx.restore();

    hCtx.save();
    hCtx.translate(rock.x, rock.y);
    hCtx.rotate(rock.rot);
    hCtx.fillStyle = '#626262';
    hCtx.beginPath();
    hCtx.ellipse(0, 0, rock.r * 1.05, rock.r * 0.78, 0, 0, Math.PI * 2);
    hCtx.fill();
    hCtx.restore();
  }
}

function drawWaterRipple(ctx, waterBlob, timeSec) {
  ctx.save();
  ctx.translate(waterBlob.cx, waterBlob.cy);
  ctx.rotate(waterBlob.angle);
  ctx.strokeStyle = 'rgba(180, 225, 228, 0.14)';
  ctx.lineWidth = 1;
  const rFactor = 0.32 + 0.45 * ((timeSec * 0.22) % 1);
  ctx.beginPath();
  ctx.ellipse(0, 0, waterBlob.rx * rFactor, waterBlob.ry * rFactor, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawAnimalVisual(ctx, a, preset, theme, timeSec, anomalous) {
  const angle = Math.atan2(a.vy, a.vx);
  const breath = 1 + Math.sin(a.phase * 0.65) * 0.045;
  const sway = Math.sin(a.phase) * 0.18;
  const r = a.size;

  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(angle);

  // Soft ground contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-1, 3, r * 1.12, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail
  ctx.strokeStyle = a.color;
  ctx.lineWidth = Math.max(1.8, r * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, 0);
  const tailLen = preset === 'marsh' ? r * 1.35 : preset === 'tiger' ? r * 1.05 : r * 0.62;
  ctx.quadraticCurveTo(
    -r - tailLen * 0.45,
    sway * r * 1.5,
    -r - tailLen,
    sway * r * 2.1
  );
  ctx.stroke();

  if (preset === 'aviary' && a.wingFlap) {
    const wingSpan = r * (1.2 + 0.55 * Math.sin(timeSec * 12 + a.id));
    ctx.fillStyle = a.color;
    ctx.beginPath();
    ctx.ellipse(0, -wingSpan * 0.62, r * 0.42, wingSpan * 0.72, -0.25, 0, Math.PI * 2);
    ctx.ellipse(0, wingSpan * 0.62, r * 0.42, wingSpan * 0.72, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Legs (articulated walk cycle)
  if (preset !== 'aviary') {
    const stride = Math.sin(a.phase) * r * 0.22;
    ctx.fillStyle = theme.stripeColor;
    const legOffsets = [
      [r * 0.42 + stride, -r * 0.48],
      [r * 0.42 - stride, r * 0.48],
      [-r * 0.45 - stride, -r * 0.46],
      [-r * 0.45 + stride, r * 0.46],
    ];
    for (const [lx, ly] of legOffsets) {
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(2, r * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Main torso
  ctx.fillStyle = a.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.02 * breath, r * (preset === 'marsh' ? 0.36 : 0.58) * breath, 0, 0, Math.PI * 2);
  ctx.fill();

  // Species details
  if (preset === 'tiger') {
    ctx.strokeStyle = theme.stripeColor;
    ctx.lineWidth = 1.6;
    for (const sx of [-0.45, -0.1, 0.25, 0.55]) {
      ctx.beginPath();
      ctx.moveTo(r * sx, -r * 0.48);
      ctx.lineTo(r * sx - 1.5, r * 0.48);
      ctx.stroke();
    }
  } else if (preset === 'elephant') {
    // Ears + trunk
    ctx.fillStyle = '#4a4946';
    ctx.beginPath();
    ctx.ellipse(r * 0.55, -r * 0.62, r * 0.36, r * 0.26, -0.5, 0, Math.PI * 2);
    ctx.ellipse(r * 0.55, r * 0.62, r * 0.36, r * 0.26, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#686762';
    ctx.lineWidth = Math.max(2.6, r * 0.24);
    ctx.beginPath();
    ctx.moveTo(r * 0.95, 0);
    ctx.quadraticCurveTo(r * 1.38, sway * r * 0.9, r * 1.52, sway * r * 1.2);
    ctx.stroke();
  } else if (preset === 'rhino') {
    // Horn
    ctx.fillStyle = '#d6cfc2';
    ctx.beginPath();
    ctx.moveTo(r * 1.05, -r * 0.14);
    ctx.lineTo(r * 1.58, 0);
    ctx.lineTo(r * 1.05, r * 0.14);
    ctx.closePath();
    ctx.fill();
  }

  // Head
  ctx.fillStyle = anomalous ? '#d9534f' : a.color;
  ctx.beginPath();
  ctx.ellipse(r * 0.82, 0, r * 0.44, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawAnimalHeat(ctx, a, preset, anomalous) {
  const angle = Math.atan2(a.vy, a.vx);
  const r = a.size;
  const peak = anomalous ? 255 : Math.round(a.heat * 255);
  const mid = Math.round(peak * 0.82);

  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(angle);

  // Soft radiant heat aura around body so animals unmistakably pop in IR
  const aura = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * (anomalous ? 1.85 : 1.45));
  aura.addColorStop(0, `rgba(${peak}, ${peak}, ${peak}, 0.95)`);
  aura.addColorStop(0.55, `rgba(${mid}, ${mid}, ${mid}, 0.45)`);
  aura.addColorStop(1, 'rgba(60, 60, 60, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.65, r * (preset === 'marsh' ? 0.9 : 1.25), 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright core torso
  ctx.fillStyle = `rgb(${peak}, ${peak}, ${peak})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.96, r * (preset === 'marsh' ? 0.34 : 0.56), 0, 0, Math.PI * 2);
  ctx.fill();

  // Head core (slightly warmer)
  const headVal = Math.min(255, peak + 8);
  ctx.fillStyle = `rgb(${headVal}, ${headVal}, ${headVal})`;
  ctx.beginPath();
  ctx.ellipse(r * 0.82, 0, r * 0.4, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm tail signature
  ctx.strokeStyle = `rgb(${Math.round(peak * 0.72)}, ${Math.round(peak * 0.72)}, ${Math.round(peak * 0.72)})`;
  ctx.lineWidth = Math.max(1.8, r * 0.2);
  ctx.beginPath();
  ctx.moveTo(-r * 0.8, 0);
  ctx.lineTo(-r * 1.5, 0);
  ctx.stroke();

  ctx.restore();
}

function drawDroneReticle(ctx, w, h, lightingMode) {
  const cx = w / 2;
  const cy = h / 2;
  ctx.save();
  ctx.strokeStyle =
    lightingMode === 'night' ? 'rgba(6, 182, 212, 0.55)' : 'rgba(238, 242, 239, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy);
  ctx.lineTo(cx - 6, cy);
  ctx.moveTo(cx + 6, cy);
  ctx.lineTo(cx + 18, cy);
  ctx.moveTo(cx, cy - 18);
  ctx.lineTo(cx, cy - 6);
  ctx.moveTo(cx, cy + 6);
  ctx.lineTo(cx, cy + 18);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.setLineDash([4, 6]);
  ctx.stroke();
  ctx.restore();
}
