import { useEffect, useRef } from 'react';

function createGlobePoints(count = 620) {
  const points = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const radiusAtY = Math.sqrt(1 - y * y);
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * radiusAtY;
    const z = Math.sin(theta) * radiusAtY;

    // Pseudo-continental density clustering so the globe has realistic glowing land-mass regions
    const wave =
      Math.sin(x * 3.1 + 0.7) * Math.cos(y * 2.7 - 0.4) +
      Math.sin(z * 2.9 - y * 1.9) * 0.65;
    const isDense = wave > 0.12;
    if (!isDense && i % 3 !== 0) continue;

    points.push({
      x,
      y,
      z,
      size: isDense ? 1.55 : 0.95,
      bright: isDense && wave > 0.55,
      cyan: i % 19 === 0,
      phase: (i * 0.37) % (Math.PI * 2),
    });
  }
  return points;
}

function createNetworkLinks(points, maxLinks = 120) {
  const hubs = points.filter((p) => p.bright).slice(0, 48);
  const links = [];
  for (let i = 0; i < hubs.length && links.length < maxLinks; i++) {
    for (let j = i + 1; j < hubs.length && links.length < maxLinks; j++) {
      const dx = hubs[i].x - hubs[j].x;
      const dy = hubs[i].y - hubs[j].y;
      const dz = hubs[i].z - hubs[j].z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > 0.25 && dist < 0.68) {
        links.push([hubs[i], hubs[j], (i + j) * 0.5]);
      }
    }
  }
  return links;
}

function createAmbientParticles(count = 46) {
  return Array.from({ length: count }, (_, i) => ({
    x: ((i * 73) % 100) / 100,
    y: ((i * 41) % 100) / 100,
    r: 0.8 + (i % 3) * 0.6,
    speed: 0.00018 + (i % 5) * 0.00005,
    phase: i * 0.7,
  }));
}

export default function HeroGlobe({ services = [] }) {
  const canvasRef = useRef(null);
  const servicesRef = useRef(services);
  const pointerRef = useRef({ tx: 0, ty: 0, cx: 0, cy: 0 });

  useEffect(() => {
    servicesRef.current = services;
  }, [services]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const points = createGlobePoints(680);
    const links = createNetworkLinks(points, 130);
    const ambient = createAmbientParticles(48);

    let width = 0;
    let height = 0;
    let rafId = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(260, rect.width);
      height = Math.max(260, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      pointerRef.current.tx = Math.max(-0.35, Math.min(0.35, nx * 0.45));
      pointerRef.current.ty = Math.max(-0.25, Math.min(0.25, ny * 0.35));
    };

    const onPointerLeave = () => {
      pointerRef.current.tx = 0;
      pointerRef.current.ty = 0;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

    const project = (px, py, pz, rotY, rotX, cx, cy, R) => {
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const x1 = px * cosY - pz * sinY;
      const z1 = px * sinY + pz * cosY;

      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const y2 = py * cosX - z1 * sinX;
      const z2 = py * sinX + z1 * cosX;

      const perspective = 2.6 / (2.6 - z2 * 0.72);
      return {
        sx: cx + x1 * R * perspective,
        sy: cy + y2 * R * perspective,
        z: z2,
        scale: perspective,
      };
    };

    const render = (time) => {
      const t = time * 0.001;
      const ptr = pointerRef.current;
      ptr.cx += (ptr.tx - ptr.cx) * 0.05;
      ptr.cy += (ptr.ty - ptr.cy) * 0.05;

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height * 0.47;
      const R = Math.min(width, height) * 0.34;
      const rotY = t * 0.22 + ptr.cx;
      const rotX = 0.24 + ptr.cy;

      // 1. Subtle floating background particles
      for (const p of ambient) {
        const py = (p.y - t * p.speed * 15) % 1;
        const wrappedY = py < 0 ? py + 1 : py;
        const alpha = 0.14 + 0.18 * Math.sin(t * 1.4 + p.phase);
        ctx.fillStyle = `rgba(192, 132, 252, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x * width, wrappedY * height, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Ambient violet radial aura behind globe
      const aura = ctx.createRadialGradient(cx, cy, R * 0.15, cx, cy, R * 1.65);
      aura.addColorStop(0, 'rgba(168, 85, 247, 0.34)');
      aura.addColorStop(0.42, 'rgba(139, 92, 246, 0.16)');
      aura.addColorStop(0.75, 'rgba(6, 182, 212, 0.05)');
      aura.addColorStop(1, 'rgba(5, 5, 10, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.65, 0, Math.PI * 2);
      ctx.fill();

      // 3. Outer orbital energy rings
      ctx.save();
      ctx.translate(cx, cy);
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        ctx.save();
        ctx.rotate((rIdx === 0 ? -0.28 : 0.36) + Math.sin(t * 0.25 + rIdx) * 0.04);
        ctx.scale(1, rIdx === 0 ? 0.34 : 0.28);
        ctx.strokeStyle = rIdx === 0 ? 'rgba(168, 85, 247, 0.32)' : 'rgba(6, 182, 212, 0.22)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(0, 0, R * (1.22 + rIdx * 0.14), 0, Math.PI * 2);
        ctx.stroke();

        // Orbiting satellite node
        const satAngle = t * (rIdx === 0 ? 0.75 : -0.55) + rIdx * 2.1;
        const sx = Math.cos(satAngle) * R * (1.22 + rIdx * 0.14);
        const sy = Math.sin(satAngle) * R * (1.22 + rIdx * 0.14);
        ctx.fillStyle = rIdx === 0 ? '#E9D5FF' : '#22D3EE';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // 4. Translucent globe core rim
      const sphereFill = ctx.createRadialGradient(cx - R * 0.28, cy - R * 0.28, R * 0.1, cx, cy, R);
      sphereFill.addColorStop(0, 'rgba(192, 132, 252, 0.24)');
      sphereFill.addColorStop(0.55, 'rgba(88, 28, 135, 0.22)');
      sphereFill.addColorStop(0.88, 'rgba(30, 27, 75, 0.32)');
      sphereFill.addColorStop(1, 'rgba(168, 85, 247, 0.45)');
      ctx.fillStyle = sphereFill;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      // 5. Interconnected network lines across front hemisphere
      ctx.lineWidth = 0.75;
      for (const [a, b, phase] of links) {
        const pa = project(a.x, a.y, a.z, rotY, rotX, cx, cy, R);
        const pb = project(b.x, b.y, b.z, rotY, rotX, cx, cy, R);
        if (pa.z < -0.15 && pb.z < -0.15) continue;
        const depth = Math.max(0, (Math.min(pa.z, pb.z) + 0.35) / 1.35);
        const pulse = 0.45 + 0.55 * Math.sin(t * 2.1 + phase);
        const alpha = depth * (0.1 + 0.24 * pulse);
        ctx.strokeStyle = `rgba(192, 132, 252, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(pa.sx, pa.sy);
        ctx.lineTo(pb.sx, pb.sy);
        ctx.stroke();
      }

      // 6. Globe surface particles
      const projected = points
        .map((p) => ({
          ...p,
          ...project(p.x, p.y, p.z, rotY, rotX, cx, cy, R),
        }))
        .sort((a, b) => a.z - b.z);

      for (const p of projected) {
        const depthFactor = Math.max(0.08, (p.z + 1) * 0.5);
        const twinkle = 0.78 + 0.22 * Math.sin(t * 2.4 + p.phase);
        const alpha = Math.min(0.95, depthFactor * twinkle * (p.bright ? 0.95 : 0.65));

        if (p.cyan) {
          ctx.fillStyle = `rgba(34, 211, 238, ${alpha.toFixed(3)})`;
        } else if (p.bright) {
          ctx.fillStyle = `rgba(243, 232, 255, ${alpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(168, 85, 247, ${alpha.toFixed(3)})`;
        }

        const radius = p.size * (0.65 + depthFactor * 0.65);
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 7. Live service status beacons mapped onto the globe
      const activeServices = servicesRef.current || [];
      activeServices.slice(0, 12).forEach((svc, idx) => {
        const lat = ((idx * 47) % 120) - 60;
        const lon = idx * 55;
        const phi = (lat * Math.PI) / 180;
        const theta = (lon * Math.PI) / 180;
        const sx = Math.cos(phi) * Math.cos(theta);
        const sy = Math.sin(phi);
        const sz = Math.cos(phi) * Math.sin(theta);

        const pos = project(sx, sy, sz, rotY, rotX, cx, cy, R);
        if (pos.z < 0.05) return;

        const color =
          svc.status === 'Healthy'
            ? '34, 197, 94'
            : svc.status === 'Down'
              ? '239, 68, 68'
              : '245, 158, 11';

        const ripple = (t * 1.4 + idx * 0.4) % 1;
        ctx.strokeStyle = `rgba(${color}, ${(1 - ripple) * 0.65})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pos.sx, pos.sy, 3 + ripple * 11, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgb(${color})`;
        ctx.beginPath();
        ctx.arc(pos.sx, pos.sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // 8. Bright planetary rim highlight around globe
      ctx.strokeStyle = 'rgba(216, 180, 254, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <div className="hero-globe-stage" aria-label="Interactive NEXUS 3D Infrastructure Globe">
      <div className="hero-horizon-glow" />
      <canvas ref={canvasRef} className="hero-globe-canvas" />
      <div className="hero-globe-caption">
        <span className="pulse" />
        <span>
          {services.length} active nodes mapped · {services.filter((s) => s.status === 'Healthy').length} healthy
        </span>
      </div>
    </div>
  );
}
