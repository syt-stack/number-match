(() => {
  "use strict";

  /**
   * 5 個關卡設定：從個位數逐步進階至四位數，並對應五階段漸進煙火
   */
  const LEVELS = [
    {
      level: 1,
      name: "入門星雲",
      cols: 4,
      rows: 4,
      min: 1,
      max: 9,
      targetSum: 10,
      sameRatio: 0.4,
      ruleText: "規則：相同數字 或 相加 = 10",
      fireworkTitle: "第 1 關通關！",
      fireworkTier: "★☆☆☆☆",
      clearDesc: "初綻星火正為你點亮夜空！準備迎接二位數挑戰。"
    },
    {
      level: 2,
      name: "極光躍遷",
      cols: 4,
      rows: 5,
      min: 10,
      max: 45,
      targetSum: 50,
      sameRatio: 0.35,
      ruleText: "規則：相同數字 或 相加 = 50",
      fireworkTitle: "第 2 關通關！",
      fireworkTier: "★★☆☆☆",
      clearDesc: "雙彩星環與星塵尾跡交織升空！接下來邁向百位湊整。"
    },
    {
      level: 3,
      name: "霓虹矩陣",
      cols: 5,
      rows: 6,
      min: 10,
      max: 90,
      targetSum: 100,
      sameRatio: 0.33,
      ruleText: "規則：相同數字 或 相加 = 100",
      fireworkTitle: "第 3 關通關！",
      fireworkTier: "★★★☆☆",
      clearDesc: "幻彩子母彈在夜空二次綻放！三位數維度即將開啟。"
    },
    {
      level: 4,
      name: "量子裂變",
      cols: 5,
      rows: 6,
      min: 100,
      max: 900,
      targetSum: 1000,
      sameRatio: 0.3,
      ruleText: "規則：相同數字 或 相加 = 1,000",
      fireworkTitle: "第 4 關通關！",
      fireworkTier: "★★★★☆",
      clearDesc: "高空霓虹交響齊射震撼全場！最終四位數關卡就在眼前。"
    },
    {
      level: 5,
      name: "超新星終章",
      cols: 6,
      rows: 6,
      min: 1000,
      max: 9000,
      targetSum: 10000,
      sameRatio: 0.28,
      ruleText: "規則：相同數字 或 相加 = 10,000",
      fireworkTitle: "全關卡制霸！",
      fireworkTier: "★★★★★",
      clearDesc: "太厲害了！你已征服五個數字維度，請盡情欣賞終極交響煙火秀！"
    }
  ];

  const BEST_SCORE_KEY = "chroma_number_match_best_v1";

  // DOM 參照
  const el = {
    levelBadge: document.getElementById("level-badge"),
    scoreValue: document.getElementById("score-value"),
    bestValue: document.getElementById("best-value"),
    comboPill: document.getElementById("combo-pill"),
    comboValue: document.getElementById("combo-value"),
    soundBtn: document.getElementById("sound-btn"),
    soundIcon: document.getElementById("sound-icon"),
    restartBtn: document.getElementById("restart-btn"),
    levelTrack: document.getElementById("level-track"),
    ruleText: document.getElementById("rule-text"),
    pairsLeft: document.getElementById("pairs-left"),
    boardFrame: document.getElementById("board-frame"),
    numberGrid: document.getElementById("number-grid"),
    floatingLayer: document.getElementById("floating-layer"),
    hintBtn: document.getElementById("hint-btn"),
    hintCount: document.getElementById("hint-count"),
    shuffleBtn: document.getElementById("shuffle-btn"),
    shuffleCount: document.getElementById("shuffle-count"),
    startOverlay: document.getElementById("start-overlay"),
    startGameBtn: document.getElementById("start-game-btn"),
    clearOverlay: document.getElementById("clear-overlay"),
    clearRankBadge: document.getElementById("clear-rank-badge"),
    clearTitle: document.getElementById("clear-title"),
    clearDesc: document.getElementById("clear-desc"),
    clearLevelScore: document.getElementById("clear-level-score"),
    clearTotalScore: document.getElementById("clear-total-score"),
    clearFireworkTier: document.getElementById("clear-firework-tier"),
    nextLevelBtn: document.getElementById("next-level-btn"),
    playAgainBtn: document.getElementById("play-again-btn"),
    fxCanvas: document.getElementById("fx-canvas"),
    fireworksCanvas: document.getElementById("fireworks-canvas")
  };

  // 遊戲狀態
  const state = {
    levelIndex: 0,
    tiles: [], // { id, value, matched, h1, h2 }
    selectedIdx: null,
    isBusy: false,
    score: 0,
    levelScore: 0,
    bestScore: loadBestScore(),
    combo: 0,
    lastMatchAt: 0,
    hintsLeft: 3,
    shufflesLeft: 3,
    soundEnabled: true
  };

  /* =========================================================
   * Web Audio API 合成音效模組（免外部音檔）
   * ========================================================= */
  const SoundEngine = (() => {
    let ctx = null;

    function ensureCtx() {
      if (!state.soundEnabled) return null;
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function playTone(freq, duration, type = "sine", gainVal = 0.08, delay = 0) {
      const audio = ensureCtx();
      if (!audio) return;
      const now = audio.currentTime + delay;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    return {
      select() {
        playTone(540, 0.08, "triangle", 0.06);
      },
      match(combo) {
        const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
        const base = scale[Math.min(combo - 1, scale.length - 1)] || 523.25;
        playTone(base, 0.16, "sine", 0.09, 0);
        playTone(base * 1.25, 0.22, "triangle", 0.07, 0.055);
      },
      mismatch() {
        playTone(190, 0.12, "sawtooth", 0.05, 0);
        playTone(150, 0.14, "sawtooth", 0.04, 0.07);
      },
      shuffle() {
        playTone(360, 0.1, "sine", 0.06, 0);
        playTone(480, 0.1, "sine", 0.06, 0.06);
        playTone(640, 0.14, "triangle", 0.06, 0.12);
      },
      fireworkPop(stage) {
        const audio = ensureCtx();
        if (!audio) return;
        const baseFreq = 120 + Math.random() * 110 + stage * 25;
        playTone(baseFreq, 0.24, "triangle", 0.045);
        playTone(baseFreq * 2.4, 0.14, "sine", 0.028, 0.03);
      },
      levelClear(stage) {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, idx) => playTone(f, 0.28, "triangle", 0.08, idx * 0.08));
        if (stage === 5) {
          playTone(1318.51, 0.45, "sine", 0.09, 0.36);
          playTone(1567.98, 0.55, "sine", 0.08, 0.46);
        }
      }
    };
  })();

  /* =========================================================
   * 遊戲內消除粒子 & 光束特效（#fx-canvas）
   * ========================================================= */
  const BoardFX = (() => {
    const canvas = el.fxCanvas;
    const ctx = canvas.getContext("2d");
    const particles = [];
    const beams = [];
    let rafId = null;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnBeam(x1, y1, x2, y2, hue1, hue2) {
      beams.push({ x1, y1, x2, y2, hue1, hue2, life: 1 });
      startLoop();
    }

    function spawnBurst(x, y, hue, count = 18) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = 2.2 + Math.random() * 4.8;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 2 + Math.random() * 3.2,
          hue: (hue + Math.random() * 48) % 360,
          life: 1,
          decay: 0.022 + Math.random() * 0.02
        });
      }
      startLoop();
    }

    function startLoop() {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(tick);
    }

    function tick() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        b.life -= 0.065;
        if (b.life <= 0) {
          beams.splice(i, 1);
          continue;
        }
        const grad = ctx.createLinearGradient(b.x1, b.y1, b.x2, b.y2);
        grad.addColorStop(0, `hsla(${b.hue1}, 100%, 70%, ${b.life})`);
        grad.addColorStop(0.5, `rgba(255, 255, 255, ${b.life})`);
        grad.addColorStop(1, `hsla(${b.hue2}, 100%, 70%, ${b.life})`);

        ctx.save();
        ctx.strokeStyle = grad;
        ctx.lineWidth = 5 * b.life + 1;
        ctx.lineCap = "round";
        ctx.shadowBlur = 18;
        ctx.shadowColor = `hsl(${b.hue1}, 100%, 65%)`;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.95;
        p.vy = p.vy * 0.95 + 0.08;
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.fillStyle = `hsl(${p.hue}, 100%, 68%)`;
        ctx.shadowBlur = 10;
        ctx.shadowColor = `hsl(${p.hue}, 100%, 60%)`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * p.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (beams.length > 0 || particles.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    }

    window.addEventListener("resize", resize);
    resize();

    return { spawnBeam, spawnBurst };
  })();

  /* =========================================================
   * 五階段漸進式通關煙火系統（#fireworks-canvas）
   * Stage 1 ~ Stage 5 華麗度逐關提升
   * ========================================================= */
  const FireworksShow = (() => {
    const canvas = el.fireworksCanvas;
    const ctx = canvas.getContext("2d");
    let running = false;
    let stage = 1;
    let rafId = null;
    let rockets = [];
    let sparks = [];
    let confetti = [];
    let skyFlash = 0;
    let nextLaunchAt = 0;
    let burstCount = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function launchRocket(targetX, targetY) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const sx = targetX !== undefined ? targetX + (Math.random() - 0.5) * 90 : w * (0.14 + Math.random() * 0.72);
      const tx = targetX !== undefined ? targetX : sx + (Math.random() - 0.5) * (stage >= 4 ? 140 : 60);
      const ty = targetY !== undefined ? targetY : h * (0.14 + Math.random() * 0.34);

      const speed = 7.5 + stage * 0.9 + Math.random() * 2;
      const dx = tx - sx;
      const dy = ty - h;
      const dist = Math.hypot(dx, dy) || 1;

      rockets.push({
        x: sx,
        y: h + 10,
        tx,
        ty,
        vx: (dx / dist) * speed,
        vy: (dy / dist) * speed,
        hue: Math.random() * 360,
        trail: []
      });
    }

    function createBurst(x, y, baseHue, isSubBurst = false) {
      SoundEngine.fireworkPop(stage);
      burstCount++;

      if (stage >= 4 && !isSubBurst) {
        skyFlash = Math.min(0.24, skyFlash + 0.14);
      }

      // 根據關卡決定綻放模式與粒子數
      const particleCount = isSubBurst
        ? 18
        : [34, 54, 76, 105, 145][stage - 1] || 40;

      const patternRoll = Math.random();
      const pattern =
        stage === 1 ? "circle" :
        stage === 2 ? (patternRoll > 0.4 ? "doubleRing" : "circle") :
        stage === 3 ? (patternRoll > 0.5 ? "star" : "doubleRing") :
        stage === 4 ? (patternRoll > 0.45 ? "chrysanthemum" : "star") :
        (["willow", "chrysanthemum", "star", "doubleRing"][Math.floor(Math.random() * 4)]);

      const secondaryHue = (baseHue + 60 + Math.random() * 120) % 360;

      for (let i = 0; i < particleCount; i++) {
        let angle = (Math.PI * 2 * i) / particleCount + (Math.random() - 0.5) * 0.08;
        let speed = 2.2 + Math.random() * (2.6 + stage * 0.75);
        let hue = i % 2 === 0 ? baseHue : secondaryHue;

        if (pattern === "doubleRing") {
          const inner = i % 2 === 0;
          speed = inner ? 2.6 + Math.random() * 0.6 : 4.8 + Math.random() * 0.9;
        } else if (pattern === "star") {
          const arm = (i % 5) * ((Math.PI * 2) / 5);
          const offset = ((i / particleCount) - 0.5) * 0.25;
          angle = arm + offset + (Math.random() - 0.5) * 0.12;
          speed = 3.2 + (i % 3) * 1.4;
        } else if (pattern === "willow") {
          speed = 1.8 + Math.random() * 5.2;
          hue = 38 + Math.random() * 20; // 流金瀑布
        }

        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          hue,
          hueShift: stage >= 4 ? (Math.random() > 0.5 ? 1.8 : -1.8) : 0,
          life: 1,
          decay: pattern === "willow" ? 0.0085 + Math.random() * 0.006 : 0.013 + Math.random() * 0.011,
          gravity: pattern === "willow" ? 0.075 : 0.048,
          friction: pattern === "willow" ? 0.98 : 0.962,
          size: isSubBurst ? 1.8 : (stage >= 4 ? 2.8 : 2.2) + Math.random() * 1.2,
          trail: [],
          maxTrail: stage >= 4 ? 8 : stage >= 2 ? 4 : 1,
          twinkle: stage >= 2 && Math.random() > 0.45,
          canSplit: !isSubBurst && stage >= 3 && i % 15 === 0 && Math.random() > 0.35
        });
      }

      // 第 5 關額外撒出彩色亮片彩帶
      if (stage === 5 && !isSubBurst && confetti.length < 180) {
        for (let c = 0; c < 18; c++) {
          confetti.push({
            x: Math.random() * window.innerWidth,
            y: -15 - Math.random() * 60,
            vx: (Math.random() - 0.5) * 2.2,
            vy: 1.8 + Math.random() * 2.4,
            w: 6 + Math.random() * 6,
            h: 4 + Math.random() * 4,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.16,
            hue: Math.random() * 360,
            life: 1
          });
        }
      }
    }

    function scheduleNextAutoLaunch(now) {
      const interval = [900, 620, 440, 320, 220][stage - 1] || 700;
      nextLaunchAt = now + interval * (0.7 + Math.random() * 0.5);

      // 高關卡齊射多發
      const salvo = stage >= 5 ? (Math.random() > 0.4 ? 2 : 1) : stage >= 4 && Math.random() > 0.55 ? 2 : 1;
      for (let i = 0; i < salvo; i++) {
        launchRocket();
      }
    }

    function loop(now) {
      if (!running) return;
      const w = window.innerWidth;
      const h = window.innerHeight;

      // 微透明清除以保留華麗光尾
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = `rgba(0, 0, 0, ${stage >= 4 ? 0.16 : 0.24})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      if (skyFlash > 0.005) {
        ctx.save();
        ctx.fillStyle = `rgba(190, 210, 255, ${skyFlash})`;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        skyFlash *= 0.88;
      }

      if (now >= nextLaunchAt) {
        scheduleNextAutoLaunch(now);
      }

      // 更新火箭
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 7) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;

        ctx.save();
        ctx.strokeStyle = `hsl(${r.hue}, 100%, 75%)`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        r.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.lineTo(r.x, r.y);
        ctx.stroke();
        ctx.restore();

        if (r.y <= r.ty || Math.hypot(r.tx - r.x, r.ty - r.y) < 14) {
          createBurst(r.x, r.y, r.hue);
          rockets.splice(i, 1);
        }
      }

      // 更新煙火火花
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        if (s.maxTrail > 1) {
          s.trail.push({ x: s.x, y: s.y });
          if (s.trail.length > s.maxTrail) s.trail.shift();
        }

        s.vx *= s.friction;
        s.vy = s.vy * s.friction + s.gravity;
        s.x += s.vx;
        s.y += s.vy;
        s.hue = (s.hue + s.hueShift + 360) % 360;
        s.life -= s.decay;

        // 第 3 關以上支援子母彈二次爆裂
        if (s.canSplit && s.life < 0.48) {
          s.canSplit = false;
          createBurst(s.x, s.y, (s.hue + 90) % 360, true);
        }

        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        const flicker = s.twinkle && Math.random() > 0.65 ? 0.35 : 1;
        const alpha = Math.max(0, s.life * flicker);

        ctx.save();
        if (s.trail.length > 1) {
          ctx.strokeStyle = `hsla(${s.hue}, 100%, 68%, ${alpha * 0.55})`;
          ctx.lineWidth = Math.max(1, s.size * 0.7);
          ctx.beginPath();
          s.trail.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }
        ctx.fillStyle = `hsla(${s.hue}, 100%, 74%, ${alpha})`;
        ctx.shadowBlur = stage >= 4 ? 12 : 6;
        ctx.shadowColor = `hsl(${s.hue}, 100%, 60%)`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * Math.max(0.35, s.life), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 第 5 關彩色亮片彩帶
      ctx.globalCompositeOperation = "source-over";
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.x += c.vx + Math.sin(c.rot) * 0.6;
        c.y += c.vy;
        c.rot += c.vRot;
        if (c.y > h + 20) {
          confetti.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = `hsla(${c.hue}, 95%, 65%, 0.9)`;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    }

    function start(targetStage) {
      stop();
      stage = Math.max(1, Math.min(5, targetStage));
      running = true;
      burstCount = 0;
      skyFlash = 0;
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // 開場立刻發射一波對應華麗度的歡迎煙火
      const initialCount = stage === 1 ? 2 : stage === 2 ? 3 : stage === 3 ? 4 : stage === 4 ? 5 : 7;
      for (let i = 0; i < initialCount; i++) {
        setTimeout(() => {
          if (running) launchRocket();
        }, i * 160);
      }
      nextLaunchAt = performance.now() + 650;
      rafId = requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      rockets = [];
      sparks = [];
      confetti = [];
      skyFlash = 0;
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }

    function burstAt(x, y) {
      if (!running) return;
      launchRocket(x, y);
    }

    window.addEventListener("resize", resize);
    resize();

    return { start, stop, burstAt };
  })();

  /* =========================================================
   * 輔助函式與盤面生成（數學保證 100% 有解）
   * ========================================================= */
  function loadBestScore() {
    try {
      return Number(localStorage.getItem(BEST_SCORE_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  function saveBestScore(val) {
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(val));
    } catch {
      // 忽略隱私模式儲存限制
    }
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function getHuePair(value) {
    const h1 = (value * 47 + 195) % 360;
    const h2 = (h1 + 52) % 360;
    return { h1, h2 };
  }

  function generateSolvableTiles(levelCfg) {
    const total = levelCfg.cols * levelCfg.rows;
    const pairCount = Math.floor(total / 2);
    const values = [];

    for (let i = 0; i < pairCount; i++) {
      const makeSame = Math.random() < levelCfg.sameRatio;
      const a = randInt(levelCfg.min, levelCfg.max);
      if (makeSame) {
        values.push(a, a);
      } else {
        const b = levelCfg.targetSum - a;
        values.push(a, b);
      }
    }

    shuffleArray(values);

    return values.map((val, idx) => {
      const { h1, h2 } = getHuePair(val);
      return {
        id: idx,
        value: val,
        matched: false,
        h1,
        h2
      };
    });
  }

  function isPairValid(a, b, levelCfg) {
    return a.value === b.value || a.value + b.value === levelCfg.targetSum;
  }

  function findValidPair() {
    const cfg = LEVELS[state.levelIndex];
    const active = [];
    for (let i = 0; i < state.tiles.length; i++) {
      if (!state.tiles[i].matched) active.push(i);
    }
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const idxA = active[i];
        const idxB = active[j];
        if (isPairValid(state.tiles[idxA], state.tiles[idxB], cfg)) {
          return [idxA, idxB];
        }
      }
    }
    return null;
  }

  /* =========================================================
   * RWD 棋盤尺寸精算與渲染
   * ========================================================= */
  function layoutGrid() {
    const cfg = LEVELS[state.levelIndex];
    const frameRect = el.boardFrame.getBoundingClientRect();
    const pad = Math.min(28, frameRect.width * 0.05);
    const availW = Math.max(180, frameRect.width - pad);
    const availH = Math.max(180, frameRect.height - pad);
    const gap = Math.max(6, Math.min(12, Math.floor(availW * 0.018)));

    const maxTileW = (availW - gap * (cfg.cols - 1)) / cfg.cols;
    const maxTileH = (availH - gap * (cfg.rows - 1)) / cfg.rows;
    const tileSide = Math.floor(Math.min(maxTileW, maxTileH, 96));

    const gridW = tileSide * cfg.cols + gap * (cfg.cols - 1);
    const gridH = tileSide * cfg.rows + gap * (cfg.rows - 1);

    el.numberGrid.style.width = `${gridW}px`;
    el.numberGrid.style.height = `${gridH}px`;
    el.numberGrid.style.gap = `${gap}px`;
    el.numberGrid.style.gridTemplateColumns = `repeat(${cfg.cols}, 1fr)`;
    el.numberGrid.style.gridTemplateRows = `repeat(${cfg.rows}, 1fr)`;
  }

  function renderLevelTrack() {
    el.levelTrack.innerHTML = "";
    LEVELS.forEach((lvl, idx) => {
      const dot = document.createElement("span");
      dot.className = "level-dot";
      if (idx < state.levelIndex) dot.classList.add("done");
      else if (idx === state.levelIndex) dot.classList.add("current");
      dot.textContent = String(lvl.level);
      dot.title = `第 ${lvl.level} 關：${lvl.name}`;
      el.levelTrack.appendChild(dot);
    });
  }

  function renderHUD() {
    const cfg = LEVELS[state.levelIndex];
    el.levelBadge.textContent = `LV.${cfg.level} / ${LEVELS.length}`;
    el.ruleText.textContent = cfg.ruleText;
    el.scoreValue.textContent = state.score.toLocaleString();
    el.bestValue.textContent = state.bestScore.toLocaleString();

    const comboDisplay = Math.max(1, state.combo);
    el.comboValue.textContent = `x${comboDisplay}`;
    el.comboPill.classList.toggle("active", state.combo >= 2);

    const remainingTiles = state.tiles.filter((t) => !t.matched).length;
    el.pairsLeft.textContent = String(remainingTiles / 2);

    el.hintCount.textContent = String(state.hintsLeft);
    el.shuffleCount.textContent = String(state.shufflesLeft);
    el.hintBtn.disabled = state.hintsLeft <= 0 || remainingTiles === 0;
    el.shuffleBtn.disabled = state.shufflesLeft <= 0 || remainingTiles <= 2;

    renderLevelTrack();
  }

  function renderBoard() {
    el.numberGrid.innerHTML = "";
    layoutGrid();

    state.tiles.forEach((tile, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const digitLen = Math.min(4, String(tile.value).length);
      btn.className = `num-tile len-${digitLen}`;
      if (tile.matched) btn.classList.add("matched");
      btn.dataset.index = String(idx);
      btn.style.setProperty("--h1", tile.h1);
      btn.style.setProperty("--h2", tile.h2);
      btn.style.animationDelay = `${Math.min(idx * 14, 280)}ms`;
      btn.setAttribute("aria-label", `數字 ${tile.value}`);

      const inner = document.createElement("span");
      inner.className = "tile-inner";
      const numSpan = document.createElement("span");
      numSpan.className = "tile-number";
      numSpan.textContent = String(tile.value);

      inner.appendChild(numSpan);
      btn.appendChild(inner);
      el.numberGrid.appendChild(btn);
    });
  }

  function spawnFloatingText(x, y, text, color = "#38bdf8") {
    const stageRect = el.floatingLayer.getBoundingClientRect();
    const div = document.createElement("div");
    div.className = "float-score";
    div.style.left = `${x - stageRect.left}px`;
    div.style.top = `${y - stageRect.top}px`;
    div.style.color = color;
    div.textContent = text;
    el.floatingLayer.appendChild(div);
    setTimeout(() => div.remove(), 920);
  }

  function clearHintHighlights() {
    el.numberGrid.querySelectorAll(".num-tile.hinted").forEach((n) => n.classList.remove("hinted"));
  }

  /* =========================================================
   * 關卡流程控制與互動邏輯
   * ========================================================= */
  function startLevel(index) {
    state.levelIndex = index;
    state.selectedIdx = null;
    state.isBusy = false;
    state.levelScore = 0;
    state.combo = 0;
    state.lastMatchAt = 0;
    state.hintsLeft = 3;
    state.shufflesLeft = 3;

    const cfg = LEVELS[index];
    state.tiles = generateSolvableTiles(cfg);

    FireworksShow.stop();
    el.clearOverlay.classList.remove("active");
    renderBoard();
    renderHUD();
  }

  function handleTileClick(idx) {
    if (state.isBusy) return;
    const tile = state.tiles[idx];
    if (!tile || tile.matched) return;

    clearHintHighlights();
    const tileEls = el.numberGrid.children;

    if (state.selectedIdx === idx) {
      tileEls[idx].classList.remove("selected");
      state.selectedIdx = null;
      return;
    }

    if (state.selectedIdx === null) {
      state.selectedIdx = idx;
      tileEls[idx].classList.add("selected");
      SoundEngine.select();
      return;
    }

    const firstIdx = state.selectedIdx;
    const firstTile = state.tiles[firstIdx];
    const firstEl = tileEls[firstIdx];
    const secondEl = tileEls[idx];
    const cfg = LEVELS[state.levelIndex];

    if (isPairValid(firstTile, tile, cfg)) {
      // 配對成功！
      state.selectedIdx = null;
      firstEl.classList.remove("selected");
      firstTile.matched = true;
      tile.matched = true;

      const now = performance.now();
      state.combo = now - state.lastMatchAt <= 4500 ? state.combo + 1 : 1;
      state.lastMatchAt = now;

      const basePoints = 100 * cfg.level;
      const bonus = (state.combo - 1) * 50 * cfg.level;
      const earned = basePoints + bonus;
      state.levelScore += earned;
      state.score += earned;

      if (state.score > state.bestScore) {
        state.bestScore = state.score;
        saveBestScore(state.bestScore);
      }

      // 取得兩格螢幕中心座標繪製炫彩連線光束與粒子
      const r1 = firstEl.getBoundingClientRect();
      const r2 = secondEl.getBoundingClientRect();
      const cx1 = r1.left + r1.width / 2;
      const cy1 = r1.top + r1.height / 2;
      const cx2 = r2.left + r2.width / 2;
      const cy2 = r2.top + r2.height / 2;

      BoardFX.spawnBeam(cx1, cy1, cx2, cy2, firstTile.h1, tile.h1);
      BoardFX.spawnBurst(cx1, cy1, firstTile.h1, 16);
      BoardFX.spawnBurst(cx2, cy2, tile.h1, 16);

      const midX = (cx1 + cx2) / 2;
      const midY = (cy1 + cy2) / 2;
      const label = state.combo >= 2 ? `+${earned}  COMBO x${state.combo}!` : `+${earned}`;
      const floatColor = state.combo >= 3 ? "#fbbf24" : "#38bdf8";
      spawnFloatingText(midX, midY, label, floatColor);

      el.boardFrame.classList.remove("board-pulse");
      void el.boardFrame.offsetWidth;
      el.boardFrame.classList.add("board-pulse");

      firstEl.classList.add("matched");
      secondEl.classList.add("matched");
      SoundEngine.match(state.combo);
      renderHUD();

      // 檢查是否全部消除
      const remaining = state.tiles.some((t) => !t.matched);
      if (!remaining) {
        state.isBusy = true;
        setTimeout(() => showLevelClear(), 450);
      }
    } else {
      // 配對失敗
      state.isBusy = true;
      state.combo = 0;
      state.selectedIdx = null;
      firstEl.classList.remove("selected");
      firstEl.classList.add("mismatch");
      secondEl.classList.add("mismatch");
      SoundEngine.mismatch();
      renderHUD();

      setTimeout(() => {
        firstEl.classList.remove("mismatch");
        secondEl.classList.remove("mismatch");
        state.isBusy = false;
      }, 360);
    }
  }

  function showLevelClear() {
    const cfg = LEVELS[state.levelIndex];
    const isFinal = state.levelIndex === LEVELS.length - 1;

    el.clearRankBadge.textContent = isFinal ? "ALL 5 STAGES COMPLETE" : `STAGE ${cfg.level} CLEAR`;
    el.clearTitle.textContent = cfg.fireworkTitle;
    el.clearDesc.textContent = cfg.clearDesc;
    el.clearLevelScore.textContent = state.levelScore.toLocaleString();
    el.clearTotalScore.textContent = state.score.toLocaleString();
    el.clearFireworkTier.textContent = cfg.fireworkTier;

    if (isFinal) {
      el.nextLevelBtn.classList.add("hidden");
      el.playAgainBtn.classList.remove("hidden");
    } else {
      el.nextLevelBtn.classList.remove("hidden");
      el.nextLevelBtn.textContent = `進入第 ${cfg.level + 1} 關（${LEVELS[state.levelIndex + 1].name}）`;
      el.playAgainBtn.classList.add("hidden");
    }

    el.clearOverlay.classList.add("active");
    SoundEngine.levelClear(cfg.level);
    FireworksShow.start(cfg.level);
  }

  function useHint() {
    if (state.isBusy || state.hintsLeft <= 0) return;
    const pair = findValidPair();
    if (!pair) return;

    state.hintsLeft--;
    clearHintHighlights();
    const tileEls = el.numberGrid.children;
    tileEls[pair[0]].classList.add("hinted");
    tileEls[pair[1]].classList.add("hinted");
    SoundEngine.select();
    renderHUD();
  }

  function useShuffle() {
    if (state.isBusy || state.shufflesLeft <= 0) return;
    const remainingIndices = [];
    const remainingData = [];

    state.tiles.forEach((tile, idx) => {
      if (!tile.matched) {
        remainingIndices.push(idx);
        remainingData.push({ value: tile.value, h1: tile.h1, h2: tile.h2 });
      }
    });

    if (remainingIndices.length <= 2) return;

    state.shufflesLeft--;
    state.selectedIdx = null;
    shuffleArray(remainingData);

    remainingIndices.forEach((idx, pos) => {
      state.tiles[idx].value = remainingData[pos].value;
      state.tiles[idx].h1 = remainingData[pos].h1;
      state.tiles[idx].h2 = remainingData[pos].h2;
    });

    SoundEngine.shuffle();
    renderBoard();
    renderHUD();
  }

  /* =========================================================
   * 事件綁定
   * ========================================================= */
  el.numberGrid.addEventListener("click", (e) => {
    const btn = e.target.closest(".num-tile");
    if (!btn) return;
    const idx = Number(btn.dataset.index);
    if (!Number.isNaN(idx)) handleTileClick(idx);
  });

  el.startGameBtn.addEventListener("click", () => {
    el.startOverlay.classList.remove("active");
    state.score = 0;
    startLevel(0);
  });

  el.nextLevelBtn.addEventListener("click", () => {
    if (state.levelIndex < LEVELS.length - 1) {
      startLevel(state.levelIndex + 1);
    }
  });

  el.playAgainBtn.addEventListener("click", () => {
    state.score = 0;
    startLevel(0);
  });

  el.restartBtn.addEventListener("click", () => {
    state.score = Math.max(0, state.score - state.levelScore);
    startLevel(state.levelIndex);
  });

  el.hintBtn.addEventListener("click", useHint);
  el.shuffleBtn.addEventListener("click", useShuffle);

  el.soundBtn.addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    el.soundIcon.textContent = state.soundEnabled ? "🔊" : "🔇";
  });

  // 點擊通關畫面空白處可施放額外煙火
  el.clearOverlay.addEventListener("click", (e) => {
    if (e.target.closest(".modal-card")) return;
    FireworksShow.burstAt(e.clientX, e.clientY);
  });

  window.addEventListener("resize", layoutGrid);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(layoutGrid).observe(el.boardFrame);
  }

  // 初始化預設背景第 1 關（等待玩家點擊開始）
  state.tiles = generateSolvableTiles(LEVELS[0]);
  renderBoard();
  renderHUD();
})();
