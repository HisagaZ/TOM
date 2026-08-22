/* ==========================================================================
   SUPERIOR DARK SOLAR ECLIPSE - INTERACTIVE CORE ENGINE
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  initSpaceCanvas();
  initCoronaCanvas();
  initParallaxAndInteraction();
});

/* --------------------------------------------------------------------------
   1. Space Particle Canvas (Subtle Cosmic Dust)
   -------------------------------------------------------------------------- */
function initSpaceCanvas() {
  const canvas = document.getElementById('space-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width, height;
  let particles = [];
  const particleCount = 70;

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    createParticles();
  }

  function createParticles() {
    particles = [];
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.2 + 0.3,
        alpha: Math.random() * 0.4 + 0.1,
        speedX: (Math.random() - 0.5) * 0.15,
        speedY: (Math.random() - 0.5) * 0.15,
        pulseSpeed: Math.random() * 0.02 + 0.005
      });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    for (let p of particles) {
      p.x += p.speedX;
      p.y += p.speedY;

      if (p.x < 0) p.x = width;
      if (p.x > width) p.x = 0;
      if (p.y < 0) p.y = height;
      if (p.y > height) p.y = 0;

      p.alpha += Math.sin(Date.now() * p.pulseSpeed) * 0.003;
      p.alpha = Math.max(0.05, Math.min(0.6, p.alpha));

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 160, 80, ${p.alpha * 0.6})`;
      ctx.shadowBlur = 4;
      ctx.shadowColor = 'rgba(255, 120, 30, 0.4)';
      ctx.fill();
    }

    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  resize();
  draw();
}

/* --------------------------------------------------------------------------
   2. Corona Ray Streams Canvas (Solar Dynamic Rays)
   -------------------------------------------------------------------------- */
let coronaIntensity = 1.0;
let shockwaves = [];

function initCoronaCanvas() {
  const canvas = document.getElementById('corona-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let size = 800;
  canvas.width = size;
  canvas.height = size;
  const center = size / 2;
  const innerRadius = 150; // matches moon size roughly

  // Pre-generate ray parameters
  const rayCount = 120;
  const rays = [];
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2;
    const length = Math.random() * 180 + 40;
    const speed = (Math.random() - 0.5) * 0.003;
    const opacity = Math.random() * 0.4 + 0.1;
    const width = Math.random() * 0.05 + 0.01;
    rays.push({ angle, length, speed, opacity, width, baseLength: length });
  }

  let rotation = 0;

  function render() {
    ctx.clearRect(0, 0, size, size);
    rotation += 0.0008;

    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(rotation);

    // Draw dynamic solar rays radiating outwards
    for (let r of rays) {
      r.angle += r.speed;
      const currentLength = (r.baseLength + Math.sin(Date.now() * 0.002 + r.angle) * 20) * coronaIntensity;

      const outerX = Math.cos(r.angle) * (innerRadius + currentLength);
      const outerY = Math.sin(r.angle) * (innerRadius + currentLength);
      const innerX = Math.cos(r.angle) * innerRadius;
      const innerY = Math.sin(r.angle) * innerRadius;

      const gradient = ctx.createLinearGradient(innerX, innerY, outerX, outerY);
      gradient.addColorStop(0, `rgba(255, 150, 30, ${r.opacity * 0.9 * coronaIntensity})`);
      gradient.addColorStop(0.3, `rgba(220, 90, 5, ${r.opacity * 0.45 * coronaIntensity})`);
      gradient.addColorStop(0.7, `rgba(140, 40, 0, ${r.opacity * 0.15 * coronaIntensity})`);
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.beginPath();
      ctx.moveTo(innerX, innerY);
      ctx.lineTo(outerX, outerY);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = r.width * innerRadius;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.restore();

    // Render interactive shockwaves from clicks
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.radius += sw.speed;
      sw.alpha -= 0.015;

      if (sw.alpha <= 0) {
        shockwaves.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.translate(center, center);
      ctx.beginPath();
      ctx.arc(0, 0, sw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 140, 30, ${sw.alpha})`;
      ctx.lineWidth = sw.lineWidth;
      ctx.shadowBlur = 20;
      ctx.shadowColor = 'rgba(255, 120, 20, 0.8)';
      ctx.stroke();
      ctx.restore();
    }

    requestAnimationFrame(render);
  }

  render();
}

/* --------------------------------------------------------------------------
   3. Mouse Parallax & Stage Interaction
   -------------------------------------------------------------------------- */
function initParallaxAndInteraction() {
  const stage = document.querySelector('.eclipse-stage');
  const moon = document.querySelector('.moon-core');
  const coronaRim = document.querySelector('.corona-rim');

  if (!stage || !moon) return;

  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;

    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;

    targetX = (mouseX - centerX) / centerX;
    targetY = (mouseY - centerY) / centerY;
  });

  function updateParallax() {
    currentX += (targetX - currentX) * 0.05;
    currentY += (targetY - currentY) * 0.05;

    // Shift moon core slightly opposite to corona for depth
    moon.style.transform = `translate(${currentX * 12}px, ${currentY * 12}px)`;
    if (coronaRim) {
      coronaRim.style.transform = `translate(${currentX * -6}px, ${currentY * -6}px)`;
    }

    requestAnimationFrame(updateParallax);
  }

  updateParallax();

  // Click on stage triggers solar burst
  stage.addEventListener('click', (e) => {
    shockwaves.push({
      radius: 155,
      speed: 4 + Math.random() * 2,
      alpha: 0.9,
      lineWidth: 3
    });

    if (window.playBurstSound) {
      window.playBurstSound();
    }
  });
}

/* --------------------------------------------------------------------------
   4. HUD Controls (Modes & Flares)
   -------------------------------------------------------------------------- */
function initHUD() {
  const btnTotality = document.getElementById('btn-totality');
  const btnDiamond = document.getElementById('btn-diamond');
  const btnCorona = document.getElementById('btn-corona');
  const diamondFlare = document.querySelector('.diamond-flare');

  function resetBtns() {
    [btnTotality, btnDiamond, btnCorona].forEach(btn => {
      if (btn) btn.classList.remove('active');
    });
  }

  if (btnTotality) {
    btnTotality.addEventListener('click', () => {
      resetBtns();
      btnTotality.classList.add('active');
      if (diamondFlare) diamondFlare.classList.remove('active');
      coronaIntensity = 0.7;
    });
  }

  if (btnDiamond) {
    btnDiamond.addEventListener('click', () => {
      resetBtns();
      btnDiamond.classList.add('active');
      if (diamondFlare) diamondFlare.classList.add('active');
      coronaIntensity = 1.2;
    });
  }

  if (btnCorona) {
    btnCorona.addEventListener('click', () => {
      resetBtns();
      btnCorona.classList.add('active');
      if (diamondFlare) diamondFlare.classList.remove('active');
      coronaIntensity = 2.2;
    });
  }
}

/* --------------------------------------------------------------------------
   5. Web Audio API Ambient Space Drone
   -------------------------------------------------------------------------- */
function initAudioSynth() {
  const btnAudio = document.getElementById('btn-audio');
  if (!btnAudio) return;

  let audioCtx = null;
  let isPlaying = false;
  let osc1, osc2, gainNode, filter;

  function toggleAudio() {
    if (!audioCtx) {
      // Create Web Audio Context
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContext();

      // Master Gain
      gainNode = audioCtx.createGain();
      gainNode.gain.setValueAtTime(0.001, audioCtx.currentTime);

      // Lowpass Filter for cosmic ambient tone
      filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(140, audioCtx.currentTime);

      // Deep Sub Drone Oscillator
      osc1 = audioCtx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(55, audioCtx.currentTime); // Low A

      // Harmonic Pulse Oscillator
      osc2 = audioCtx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(110.5, audioCtx.currentTime); // Slight detune

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      osc1.start();
      osc2.start();
    }

    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    if (!isPlaying) {
      gainNode.gain.linearRampToValueAtTime(0.18, audioCtx.currentTime + 2.5);
      btnAudio.classList.add('active');
      isPlaying = true;
    } else {
      gainNode.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + 1.5);
      btnAudio.classList.remove('active');
      isPlaying = false;
    }
  }

  window.playBurstSound = function() {
    if (!audioCtx || !isPlaying) return;
    try {
      const burstOsc = audioCtx.createOscillator();
      const burstGain = audioCtx.createGain();
      burstOsc.type = 'sine';
      burstOsc.frequency.setValueAtTime(180, audioCtx.currentTime);
      burstOsc.frequency.exponentialRampToValueAtTime(45, audioCtx.currentTime + 0.8);

      burstGain.gain.setValueAtTime(0.25, audioCtx.currentTime);
      burstGain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.8);

      burstOsc.connect(burstGain);
      burstGain.connect(audioCtx.destination);

      burstOsc.start();
      burstOsc.stop(audioCtx.currentTime + 0.85);
    } catch (e) {}
  };

  btnAudio.addEventListener('click', toggleAudio);
}
