// ===== PARTICLE CANVAS =====
(function () {
  const canvas = document.getElementById('particles-canvas');
  const ctx = canvas.getContext('2d');
  let W, H, particles = [], animId;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function Particle() {
    this.reset();
  }
  Particle.prototype.reset = function () {
    this.x = Math.random() * W;
    this.y = Math.random() * H;
    this.r = Math.random() * 1.5 + 0.4;
    this.vx = (Math.random() - 0.5) * 0.25;
    this.vy = (Math.random() - 0.5) * 0.25;
    this.alpha = Math.random() * 0.5 + 0.1;
    this.color = Math.random() > 0.5 ? '#14d6b8' : '#39ff9a';
  };
  Particle.prototype.update = function () {
    this.x += this.vx;
    this.y += this.vy;
    if (this.x < 0 || this.x > W || this.y < 0 || this.y > H) this.reset();
  };
  Particle.prototype.draw = function () {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.globalAlpha = this.alpha;
    ctx.fill();
    ctx.globalAlpha = 1;
  };

  function init() {
    resize();
    particles = Array.from({ length: 100 }, () => new Particle());
    loop();
  }

  function drawConnections() {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 100) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = '#14d6b8';
          ctx.globalAlpha = (1 - dist / 100) * 0.08;
          ctx.lineWidth = 0.5;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  function loop() {
    ctx.clearRect(0, 0, W, H);
    particles.forEach(p => { p.update(); p.draw(); });
    drawConnections();
    animId = requestAnimationFrame(loop);
  }

  window.addEventListener('resize', () => { resize(); });
  init();
})();

// ===== NAVBAR SCROLL =====
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 40);
}, { passive: true });

// ===== SCROLL REVEAL =====
const revealEls = document.querySelectorAll('.reveal, .reveal-up');
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      // stagger siblings
      const siblings = entry.target.parentElement.querySelectorAll('.reveal, .reveal-up');
      let delay = 0;
      siblings.forEach((sib, idx) => { if (sib === entry.target) delay = idx * 80; });
      setTimeout(() => entry.target.classList.add('visible'), delay);
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.08 });
revealEls.forEach(el => revealObserver.observe(el));

// ===== STAT BAR ANIMATION =====
const statFills = document.querySelectorAll('.stat-fill');
const barObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const el = entry.target;
      const w = el.style.width;
      el.style.width = '0%';
      setTimeout(() => { el.style.width = w; }, 200);
      barObserver.unobserve(el);
    }
  });
}, { threshold: 0.3 });
statFills.forEach(el => barObserver.observe(el));

// ===== SIGNUP FORM =====
function handleSignup(e) {
  e.preventDefault();
  const name = document.getElementById('fullname').value.trim();
  const level = document.getElementById('studylevel').value;
  const goal = document.getElementById('goal').value.trim();

  if (!name || !level || !goal) {
    showToast('Please fill in all fields to continue.', 'error');
    return;
  }

  const btn = e.target.querySelector('.btn-form-submit');
  btn.innerHTML = '<span>Setting up your space...</span> <span class="btn-arrow">⏳</span>';
  btn.disabled = true;

  setTimeout(() => {
    btn.innerHTML = '<span>Study Space Created! 🎉</span> <span class="btn-arrow">✓</span>';
    btn.style.background = 'linear-gradient(135deg, #39ff9a, #14d6b8)';
    showToast(`Welcome aboard, ${name}! Your study space is ready.`, 'success');
  }, 1600);
}

// ===== TOAST =====
function showToast(message, type = 'success') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span>${type === 'success' ? '✓' : '⚠'}</span><span>${message}</span>`;
  toast.style.cssText = `
    position: fixed; bottom: 28px; left: 50%; transform: translateX(-50%) translateY(20px);
    background: ${type === 'success' ? 'rgba(20,214,184,0.15)' : 'rgba(255,91,91,0.15)'};
    border: 1px solid ${type === 'success' ? 'rgba(20,214,184,0.4)' : 'rgba(255,91,91,0.4)'};
    color: ${type === 'success' ? '#14d6b8' : '#ff5b5b'};
    padding: 12px 24px; border-radius: 50px; font-size: 14px; font-weight: 500;
    display: flex; align-items: center; gap: 10px;
    backdrop-filter: blur(20px); z-index: 9999;
    transition: all 0.4s ease; opacity: 0; white-space: nowrap; max-width: 90vw;
    font-family: 'Inter', sans-serif;
  `;
  document.body.appendChild(toast);
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
  });
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(-50%) translateY(20px)';
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

// ===== SMOOTH NAV SCROLL =====
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const target = document.querySelector(a.getAttribute('href'));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

// ===== DASHBOARD FLOATING PARALLAX (desktop) =====
document.addEventListener('mousemove', (e) => {
  if (window.innerWidth < 768) return;
  const dashboard = document.querySelector('.hero-dashboard');
  if (!dashboard) return;
  const rx = (e.clientY / window.innerHeight - 0.5) * 6;
  const ry = (e.clientX / window.innerWidth - 0.5) * -6;
  dashboard.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(0px)`;
});

// ===== SUBJECT CHIP TOGGLE =====
document.querySelectorAll('.subject-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.subject-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
  });
});

// ===== COUNTER ANIMATION =====
function animateCounter(el, target, suffix = '') {
  let start = 0;
  const duration = 1500;
  const step = (ts) => {
    if (!start) start = ts;
    const progress = Math.min((ts - start) / duration, 1);
    el.textContent = Math.floor(progress * target) + suffix;
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ===== FEATURE CARD HOVER GLOW =====
document.querySelectorAll('.feature-card').forEach(card => {
  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    card.style.setProperty('--gx', `${x}%`);
    card.style.setProperty('--gy', `${y}%`);
  });
});

console.log('%c Smart Study Hub 🧠 ', 'background: #14d6b8; color: #06080f; font-weight: bold; font-size: 16px; padding: 4px 8px; border-radius: 4px;');
