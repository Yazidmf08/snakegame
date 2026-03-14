(() => {
    'use strict';

    // ── Constants ────────────────────────────────
    const GRID      = 20;       // grid cells per axis
    const BASE_SPEED = 130;     // ms per tick at start
    const MIN_SPEED  = 60;      // fastest possible tick
    const SPEED_STEP = 2;       // ms faster per food eaten

    // ── Colors & Style ──────────────────────────
    const COLORS = {
        bg:         '#111827',
        grid:       'rgba(148, 163, 184, 0.04)',
        snakeHead:  '#22d3ee',
        snakeBody:  '#06b6d4',
        snakeGlow:  'rgba(34, 211, 238, 0.45)',
        food:       '#f87171',
        foodGlow:   'rgba(248, 113, 113, 0.50)',
        foodAlt:    '#fbbf24',
        foodAltGlow:'rgba(251, 191, 36, 0.50)',
        eyes:       '#0a0e1a',
        trail:      'rgba(34, 211, 238, 0.06)',
    };

    // ── DOM Elements ────────────────────────────
    const canvas   = document.getElementById('gameCanvas');
    const ctx      = canvas.getContext('2d');
    const overlay  = document.getElementById('overlay');
    const overlayIcon  = document.getElementById('overlay-icon');
    const overlayTitle = document.getElementById('overlay-title');
    const overlayText  = document.getElementById('overlay-text');
    const btnPlay      = document.getElementById('btn-play');
    const scoreEl      = document.getElementById('score');
    const highscoreEl  = document.getElementById('highscore');
    const particlesEl  = document.getElementById('particles');

    // ── Game State ──────────────────────────────
    let cell, snake, dir, nextDir, food, score, highScore,
        speed, interval, state, foodType, foodPulse;

    // states: 'idle' | 'playing' | 'paused' | 'dead'
    state = 'idle';
    highScore = parseInt(localStorage.getItem('snake_hs') || '0', 10);
    highscoreEl.textContent = highScore;
    foodPulse = 0;

    // ── Canvas Sizing ───────────────────────────
    function resize() {
        const wrapper = document.getElementById('canvas-wrapper');
        const size = Math.min(wrapper.clientWidth, wrapper.clientHeight);
        canvas.width  = size * devicePixelRatio;
        canvas.height = size * devicePixelRatio;
        canvas.style.width  = size + 'px';
        canvas.style.height = size + 'px';
        ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
        cell = size / GRID;
        draw();
    }
    window.addEventListener('resize', resize);
    resize();

    // ── Particles Background ────────────────────
    function spawnParticles() {
        for (let i = 0; i < 18; i++) {
            const p = document.createElement('div');
            p.className = 'particle';
            const s = Math.random() * 4 + 2;
            const colors = ['#22d3ee', '#a78bfa', '#34d399', '#fbbf24'];
            p.style.cssText = `
                width:${s}px; height:${s}px;
                left:${Math.random()*100}%;
                bottom:${-10}%;
                background:${colors[Math.floor(Math.random()*colors.length)]};
                animation-duration:${Math.random()*12+8}s;
                animation-delay:${Math.random()*10}s;
            `;
            particlesEl.appendChild(p);
        }
    }
    spawnParticles();

    // ── Init / Reset ────────────────────────────
    function init() {
        const mid = Math.floor(GRID / 2);
        snake = [
            { x: mid, y: mid },
            { x: mid - 1, y: mid },
            { x: mid - 2, y: mid },
        ];
        dir     = { x: 1, y: 0 };
        nextDir = { x: 1, y: 0 };
        score   = 0;
        speed   = BASE_SPEED;
        scoreEl.textContent = '0';
        placeFood();
    }

    // ── Place Food ──────────────────────────────
    function placeFood() {
        const occupied = new Set(snake.map(s => `${s.x},${s.y}`));
        let pos;
        do {
            pos = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
        } while (occupied.has(`${pos.x},${pos.y}`));
        food = pos;
        foodType = Math.random() < 0.2 ? 'golden' : 'normal';
    }

    // ── Game Tick ───────────────────────────────
    function tick() {
        dir = { ...nextDir };
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

        // wall collision
        if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID) {
            return gameOver();
        }
        // self collision
        for (const seg of snake) {
            if (seg.x === head.x && seg.y === head.y) return gameOver();
        }

        snake.unshift(head);

        // eat food?
        if (head.x === food.x && head.y === food.y) {
            const points = foodType === 'golden' ? 3 : 1;
            score += points;
            scoreEl.textContent = score;
            popScore();
            speed = Math.max(MIN_SPEED, speed - SPEED_STEP);
            clearInterval(interval);
            interval = setInterval(tick, speed);
            placeFood();
            spawnEatParticles(head);
        } else {
            snake.pop();
        }

        draw();
    }

    // ── Drawing ─────────────────────────────────
    function draw() {
        const w = canvas.width / devicePixelRatio;
        const h = canvas.height / devicePixelRatio;

        // bg
        ctx.fillStyle = COLORS.bg;
        ctx.fillRect(0, 0, w, h);

        // subtle grid
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 0.5;
        for (let i = 1; i < GRID; i++) {
            ctx.beginPath();
            ctx.moveTo(i * cell, 0);
            ctx.lineTo(i * cell, h);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i * cell);
            ctx.lineTo(w, i * cell);
            ctx.stroke();
        }

        if (state === 'idle' && !snake) return;

        // trail (ghost segments)
        for (let i = snake.length - 1; i >= 1; i--) {
            const s = snake[i];
            const alpha = 0.04 * (1 - i / snake.length);
            ctx.fillStyle = `rgba(34, 211, 238, ${alpha})`;
            ctx.fillRect(s.x * cell, s.y * cell, cell, cell);
        }

        // food with pulse
        foodPulse += 0.06;
        const pulseScale = 1 + Math.sin(foodPulse) * 0.1;
        const fColor = foodType === 'golden' ? COLORS.foodAlt : COLORS.food;
        const fGlow  = foodType === 'golden' ? COLORS.foodAltGlow : COLORS.foodGlow;
        const fx = food.x * cell + cell / 2;
        const fy = food.y * cell + cell / 2;
        const fr = (cell / 2 - 2) * pulseScale;

        ctx.save();
        ctx.shadowColor = fGlow;
        ctx.shadowBlur = 18;
        ctx.fillStyle = fColor;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // inner shine for food
        const grad = ctx.createRadialGradient(fx - fr * 0.25, fy - fr * 0.25, fr * 0.1, fx, fy, fr);
        grad.addColorStop(0, 'rgba(255,255,255,0.35)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();

        // snake body
        const pad = 1;
        for (let i = snake.length - 1; i >= 0; i--) {
            const s = snake[i];
            const t = i / snake.length;
            const r = cell - pad * 2;
            const cornerR = i === 0 ? r * 0.4 : r * 0.28;

            // glow on head
            if (i === 0) {
                ctx.save();
                ctx.shadowColor = COLORS.snakeGlow;
                ctx.shadowBlur = 14;
            }

            // gradient from head to tail
            const hue = 185 + t * 15;
            const light = 55 - t * 12;
            ctx.fillStyle = `hsl(${hue}, 80%, ${light}%)`;
            roundRect(ctx, s.x * cell + pad, s.y * cell + pad, r, r, cornerR);
            ctx.fill();

            if (i === 0) ctx.restore();
        }

        // draw eyes on head
        drawEyes(snake[0], dir);
    }

    function drawEyes(head, d) {
        const cx = head.x * cell + cell / 2;
        const cy = head.y * cell + cell / 2;
        const eyeR = cell * 0.10;
        const offset = cell * 0.2;
        const perp = { x: -d.y, y: d.x };

        const e1x = cx + d.x * offset * 0.5 + perp.x * offset;
        const e1y = cy + d.y * offset * 0.5 + perp.y * offset;
        const e2x = cx + d.x * offset * 0.5 - perp.x * offset;
        const e2y = cy + d.y * offset * 0.5 - perp.y * offset;

        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(e1x, e1y, eyeR * 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(e2x, e2y, eyeR * 1.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = COLORS.eyes;
        ctx.beginPath();
        ctx.arc(e1x + d.x * 1.2, e1y + d.y * 1.2, eyeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(e2x + d.x * 1.2, e2y + d.y * 1.2, eyeR, 0, Math.PI * 2);
        ctx.fill();
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    // ── Eat Particle Effect ─────────────────────
    function spawnEatParticles(pos) {
        const wrapper = document.getElementById('canvas-wrapper');
        const rect = wrapper.getBoundingClientRect();
        const scale = rect.width / (canvas.width / devicePixelRatio);
        const cx = rect.left + (pos.x * cell + cell / 2) * scale;
        const cy = rect.top  + (pos.y * cell + cell / 2) * scale;
        for (let i = 0; i < 8; i++) {
            const p = document.createElement('div');
            const sz = Math.random() * 6 + 3;
            const angle = (Math.PI * 2 / 8) * i + Math.random() * 0.4;
            const dist = Math.random() * 30 + 15;
            p.style.cssText = `
                position:fixed;
                width:${sz}px;height:${sz}px;
                left:${cx}px;top:${cy}px;
                background:${foodType==='golden'?COLORS.foodAlt:COLORS.food};
                border-radius:50%;
                pointer-events:none;
                z-index:10;
                transition: all .45s cubic-bezier(.2,1,.3,1);
                opacity:1;
            `;
            document.body.appendChild(p);
            requestAnimationFrame(() => {
                p.style.transform = `translate(${Math.cos(angle)*dist}px,${Math.sin(angle)*dist}px) scale(0)`;
                p.style.opacity = '0';
            });
            setTimeout(() => p.remove(), 500);
        }
    }

    // ── Score Pop Animation ─────────────────────
    function popScore() {
        scoreEl.classList.add('pop');
        setTimeout(() => scoreEl.classList.remove('pop'), 200);
    }

    // ── Game Over ───────────────────────────────
    function gameOver() {
        state = 'dead';
        clearInterval(interval);
        if (score > highScore) {
            highScore = score;
            localStorage.setItem('snake_hs', highScore);
            highscoreEl.textContent = highScore;
        }
        overlayIcon.textContent  = '💀';
        overlayTitle.textContent = 'Game Over!';
        overlayText.textContent  = `Skor: ${score}  •  Terbaik: ${highScore}`;
        btnPlay.textContent      = 'MAIN LAGI';
        overlay.classList.remove('hidden');
        // shake canvas
        const wrapper = document.getElementById('canvas-wrapper');
        wrapper.style.animation = 'none';
        void wrapper.offsetWidth;
        wrapper.style.animation = 'shake .35s ease';
    }

    // ── Start / Restart ─────────────────────────
    function startGame() {
        init();
        overlay.classList.add('hidden');
        state = 'playing';
        draw();
        clearInterval(interval);
        interval = setInterval(tick, speed);
    }

    // ── Pause / Resume ──────────────────────────
    function togglePause() {
        if (state === 'playing') {
            state = 'paused';
            clearInterval(interval);
            overlayIcon.textContent  = '⏸️';
            overlayTitle.textContent = 'Paused';
            overlayText.textContent  = 'Tekan P atau SPACE untuk lanjut';
            btnPlay.textContent      = 'LANJUT';
            overlay.classList.remove('hidden');
        } else if (state === 'paused') {
            state = 'playing';
            overlay.classList.add('hidden');
            interval = setInterval(tick, speed);
        }
    }

    // ── Input Handling ──────────────────────────
    const DIRS = {
        ArrowUp:    { x:  0, y: -1 }, w: { x:  0, y: -1 }, W: { x:  0, y: -1 },
        ArrowDown:  { x:  0, y:  1 }, s: { x:  0, y:  1 }, S: { x:  0, y:  1 },
        ArrowLeft:  { x: -1, y:  0 }, a: { x: -1, y:  0 }, A: { x: -1, y:  0 },
        ArrowRight: { x:  1, y:  0 }, d: { x:  1, y:  0 }, D: { x:  1, y:  0 },
    };

    document.addEventListener('keydown', e => {
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (state === 'idle' || state === 'dead') return startGame();
            if (state === 'playing' || state === 'paused') return togglePause();
        }
        if ((e.key === 'p' || e.key === 'P') && (state === 'playing' || state === 'paused')) {
            return togglePause();
        }
        const newDir = DIRS[e.key];
        if (newDir && state === 'playing') {
            // prevent 180° turn
            if (newDir.x + dir.x !== 0 || newDir.y + dir.y !== 0) {
                nextDir = newDir;
            }
        }
    });

    // Button
    btnPlay.addEventListener('click', () => {
        if (state === 'idle' || state === 'dead') startGame();
        else if (state === 'paused') togglePause();
    });

    // Mobile controls
    const mobileMap = {
        'ctrl-up':    { x:  0, y: -1 },
        'ctrl-down':  { x:  0, y:  1 },
        'ctrl-left':  { x: -1, y:  0 },
        'ctrl-right': { x:  1, y:  0 },
    };
    Object.entries(mobileMap).forEach(([id, d]) => {
        const btn = document.getElementById(id);
        btn.addEventListener('touchstart', e => {
            e.preventDefault();
            if (state !== 'playing') return;
            if (d.x + dir.x !== 0 || d.y + dir.y !== 0) nextDir = d;
        }, { passive: false });
        btn.addEventListener('click', () => {
            if (state !== 'playing') return;
            if (d.x + dir.x !== 0 || d.y + dir.y !== 0) nextDir = d;
        });
    });

    // Swipe support
    let touchStart = null;
    canvas.addEventListener('touchstart', e => {
        touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { passive: true });

    canvas.addEventListener('touchend', e => {
        if (!touchStart) return;
        const dx = e.changedTouches[0].clientX - touchStart.x;
        const dy = e.changedTouches[0].clientY - touchStart.y;
        const absDx = Math.abs(dx), absDy = Math.abs(dy);
        if (Math.max(absDx, absDy) < 20) {
            // tap
            if (state === 'idle' || state === 'dead') startGame();
            return;
        }
        let newDir;
        if (absDx > absDy) newDir = dx > 0 ? { x:1,y:0 } : { x:-1,y:0 };
        else                newDir = dy > 0 ? { x:0,y:1 } : { x:0,y:-1 };
        if (state === 'playing' && (newDir.x + dir.x !== 0 || newDir.y + dir.y !== 0)) {
            nextDir = newDir;
        }
        touchStart = null;
    }, { passive: true });

    // ── Shake keyframe (injected once) ──────────
    const styleSheet = document.createElement('style');
    styleSheet.textContent = `
        @keyframes shake {
            0%, 100% { transform: translateX(0); }
            20%  { transform: translateX(-6px); }
            40%  { transform: translateX(6px); }
            60%  { transform: translateX(-4px); }
            80%  { transform: translateX(4px); }
        }
    `;
    document.head.appendChild(styleSheet);

    // ── Animation loop for food pulse while playing ──
    function animLoop() {
        if (state === 'playing') draw();
        requestAnimationFrame(animLoop);
    }
    requestAnimationFrame(animLoop);

})();
