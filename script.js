const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const bgCanvas = document.getElementById("bgCanvas");
const bgCtx = bgCanvas.getContext("2d");

const langScreen = document.getElementById("langScreen");
const menuOverlay = document.getElementById("menuOverlay");
const bootScreen = document.getElementById("bootScreen");
const highScoreDisplay = document.getElementById("highScoreDisplay");
const gameWrapper = document.getElementById("gameWrapper");
const flashOverlay = document.getElementById("flashOverlay");
const resetBtn = document.getElementById("resetBtn");
const homeBtn = document.getElementById("homeBtn");

// ترجمه‌ها
const translations = {
    en: {
        title: "NEON SNAKE", subtitle: "GOD EDITION", diff_label: "SELECT DIFFICULTY:",
        easy: "EASY", normal: "NORMAL", hard: "HARD",
        high_score: "HIGH SCORE", score: "SCORE", dash: "BOOST", info: "HOLD SPACE FOR HYPER-BOOST",
        game_over: "SYSTEM FAILURE", final_score: "FINAL SCORE", restart: "[ PRESS ENTER TO REBOOT ]",
        shield: "SHIELD UP!", shield_lost: "SHIELD BREACHED!", gold: "JACKPOT!", frenzy: "FRENZY!", time: "TIME WARP!",
        boot: ["KERNEL LOAD...", "PHYSICS ENGINE OK...", "CONNECTING NEURAL NET...", "READY."],
        font: "'Orbitron', sans-serif"
    },
    fr: {
        title: "SERPENT NÉON", subtitle: "ÉDITION DIEU", diff_label: "DIFFICULTÉ:",
        easy: "FACILE", normal: "NORMAL", hard: "DIFFICILE",
        high_score: "MEILLEUR SCORE", score: "SCORE", dash: "BOOST", info: "ESPACE POUR BOOST",
        game_over: "ÉCHEC CRITIQUE", final_score: "SCORE FINAL", restart: "[ ENTRÉE POUR REDÉMARRER ]",
        shield: "BOUCLIER!", shield_lost: "BOUCLIER PERDU!", gold: "GROS LOT!", frenzy: "FRENZY!", time: "TEMPS LENT!",
        boot: ["DÉMARRAGE...", "MOTEUR PHYSIQUE OK...", "CONNEXION NEURONALE...", "PRÊT."],
        font: "'Orbitron', sans-serif"
    },
    fa: {
        title: "مار نئونی", subtitle: "نسخه خدا", diff_label: "سطح سختی:",
        easy: "آسان", normal: "معمولی", hard: "سخت",
        high_score: "رکورد", score: "امتیاز", dash: "سرعت", info: "برای سرعت، Space را نگه دارید",
        game_over: "شکست سیستم!", final_score: "امتیاز نهایی", restart: "[ شروع مجدد با Enter ]",
        shield: "سپر فعال!", shield_lost: "سپر شکست!", gold: "جایزه بزرگ!", frenzy: "جنون!", time: "توقف زمان!",
        boot: ["بارگذاری هسته...", "موتور فیزیک...", "اتصال عصبی...", "سیستم آماده."],
        font: "'Lalezar', sans-serif"
    }
};

const SCREEN_WIDTH = 600;
const SCREEN_HEIGHT = 600;
const UNIT_SIZE = 25;

let currentLang = 'en';
let baseSpeed = 90;
let difficulty = 'normal'; 
let running = false;
let inMenu = true; 
let gameOverState = false;
let isDashing = false;
let score = 0;
let highScore = 0;
let comboMultiplier = 1;
let lastEatTime = 0;
let animationId;

// Entities
let snake = [];
let apple = {x: 0, y: 0, type: 'normal'}; 
let items = {
    shield: {x: -100, y: -100, active: false},
    frenzy: {x: -100, y: -100, active: false},
    time: {x: -100, y: -100, active: false}
};

let hasShield = false;
let isFrenzy = false;
let isTimeSlow = false;
let frenzyTimer = 0;
let timeSlowTimer = 0;

let velocity = {x: UNIT_SIZE, y: 0};
let nextVelocity = {x: UNIT_SIZE, y: 0};
let particles = [];
let floatingTexts = [];
let hue = 0;
let mouseX = 0; let mouseY = 0;

// --- Audio ---
const AudioContext = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioContext();

function playSound(type) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (inMenu && type !== 'type') return; 
    
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;

    if (type === 'type') { 
        osc.type = 'square'; osc.frequency.setValueAtTime(800, now);
        gain.gain.setValueAtTime(0.05, now); osc.start(now); osc.stop(now + 0.03);
    } else if (type === 'eat') {
        osc.type = 'triangle'; osc.frequency.setValueAtTime(isFrenzy?800:600 + (comboMultiplier*50), now);
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
        gain.gain.setValueAtTime(0.1, now); gain.gain.linearRampToValueAtTime(0, now+0.1);
        osc.start(now); osc.stop(now + 0.1);
    } else if (type === 'powerup') {
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(200, now);
        osc.frequency.linearRampToValueAtTime(800, now + 0.5);
        gain.gain.setValueAtTime(0.1, now); gain.gain.linearRampToValueAtTime(0, now+0.5);
        osc.start(now); osc.stop(now + 0.5);
    } else if (type === 'die') {
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.5);
        gain.gain.setValueAtTime(0.3, now); gain.gain.linearRampToValueAtTime(0, now+0.5);
        osc.start(now); osc.stop(now + 0.5);
    }
}

// --- Graphics Classes ---
class Particle {
    constructor(x, y, color, speed) {
        this.x=x; this.y=y; this.color=color; 
        let angle = Math.random() * Math.PI * 2;
        this.vx=Math.cos(angle)*speed; this.vy=Math.sin(angle)*speed; 
        this.life=1.0; this.gravity = 0.2;
    }
    update() { 
        this.x+=this.vx; this.y+=this.vy; 
        this.life-=0.02; 
    }
    draw(ctx) {
        ctx.globalAlpha=this.life; ctx.fillStyle=this.color;
        ctx.beginPath(); ctx.arc(this.x,this.y,Math.random()*4,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=1;
    }
}

class FloatingText {
    constructor(text, x, y, color) {
        this.text = text; this.x = x; this.y = y; this.color = color; this.life = 1.0;
    }
    update() { this.y -= 1.5; this.life -= 0.02; }
    draw(ctx) {
        ctx.globalAlpha = this.life; ctx.fillStyle = this.color;
        ctx.font = currentLang==='fa'?"24px Lalezar":"20px Orbitron";
        ctx.textAlign = "center"; 
        ctx.shadowColor = this.color; ctx.shadowBlur = 10;
        ctx.fillText(this.text, this.x, this.y); 
        ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
}

class WarpGrid {
    constructor() {
        this.points = [];
        for(let y=0; y<=SCREEN_HEIGHT; y+=30) for(let x=0; x<=SCREEN_WIDTH; x+=30) 
            this.points.push({x:x,y:y,ox:x,oy:y,vx:0,vy:0});
    }
    update(tx, ty, mx, my) {
        for(let p of this.points) {
            p.vx = (p.vx - (p.x-p.ox)*0.1)*0.85; 
            p.vy = (p.vy - (p.y-p.oy)*0.1)*0.85;
            
            if(tx!=null) {
                const d = Math.sqrt((p.x-tx)**2 + (p.y-ty)**2);
                if(d < 100) {
                    const f = (100-d)/100 * 10;
                    const ang = Math.atan2(p.y-ty, p.x-tx);
                    p.vx += Math.cos(ang)*f; p.vy += Math.sin(ang)*f;
                }
            }
            if(mx!=null && inMenu) {
                const d = Math.sqrt((p.x-mx)**2 + (p.y-my)**2);
                if(d < 150) {
                    const f = (150-d)/150 * 5;
                    const ang = Math.atan2(p.y-my, p.x-mx);
                    p.vx += Math.cos(ang)*f; p.vy += Math.sin(ang)*f;
                }
            }
            p.x+=p.vx; p.y+=p.vy;
        }
    }
    draw(ctx) {
        ctx.strokeStyle = isFrenzy ? "rgba(255, 50, 50, 0.3)" : "rgba(0, 255, 255, 0.15)";
        ctx.lineWidth = 1; ctx.beginPath();
        this.points.forEach(p => { 
            ctx.moveTo(p.x, p.y); ctx.rect(p.x, p.y, 1.5, 1.5); 
        });
        ctx.stroke();
    }
}
const grid = new WarpGrid();

function createExplosion(x, y, color) {
    for(let i=0; i<15; i++) particles.push(new Particle(x+12, y+12, color, 6));
}

// --- Logic ---
function setLanguage(lang) {
    currentLang = lang;
    const dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.dir = dir; 
    document.body.style.fontFamily = translations[lang].font;
    bootScreen.style.direction = dir;
    bootScreen.style.alignItems = lang === 'fa' ? "flex-start" : "flex-start";
    
    updateMenuTexts();
    langScreen.style.opacity = "0";
    setTimeout(() => { 
        langScreen.style.display = "none"; 
        bootScreen.style.display = "flex"; 
        runBootSequence(); 
    }, 500);
}

function updateMenuTexts() {
    const t = translations[currentLang];
    document.getElementById('menuTitle').innerText = t.title;
    document.getElementById('menuSubtitle').innerText = t.subtitle;
    document.getElementById('menuDiffLabel').innerText = t.diff_label;
    document.getElementById('btnEasy').innerHTML = t.easy;
    document.getElementById('btnNormal').innerHTML = t.normal;
    document.getElementById('btnHard').innerHTML = t.hard;
    document.getElementById('highScoreLabel').innerText = t.high_score;
    document.getElementById('infoText').innerText = t.info;
    const btns = document.querySelectorAll('.difficulty-btn');
    btns.forEach(b => b.style.fontFamily = t.font);
    highScore = localStorage.getItem(`snakeScore_${currentLang}`) || 0;
    highScoreDisplay.innerText = highScore;
}

function runBootSequence() {
    const lines = translations[currentLang].boot;
    let lineIndex = 0; let charIndex = 0;
    bootScreen.innerHTML = "";
    const int = setInterval(() => {
        if(lineIndex >= lines.length) {
            clearInterval(int);
            setTimeout(() => { 
                bootScreen.style.opacity="0"; 
                setTimeout(() => { 
                    bootScreen.style.display="none"; 
                    menuOverlay.style.display="flex"; 
                    startAutoPlay();
                }, 500); 
            }, 500);
            return;
        }
        const line = lines[lineIndex];
        if(charIndex < line.length) {
            bootScreen.innerHTML += line[charIndex++];
            if(Math.random()>0.7) playSound('type');
        } else {
            bootScreen.innerHTML += "<br>"; lineIndex++; charIndex=0;
        }
    }, 40);
}

function startAutoPlay() {
    inMenu = true;
    running = true;
    resetBtn.style.display = "none"; 
    homeBtn.style.display = "none";
    gameOverState = false;
    snake = [{x: 300, y: 300}, {x: 275, y: 300}, {x: 250, y: 300}];
    velocity = {x: 25, y: 0}; nextVelocity = {x: 25, y: 0};
    particles = [];
    createApple();
    lastTime = performance.now();
    
    if(animationId) cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(gameLoop);
}

function startGameSequence(diff) {
    difficulty = diff;
    baseSpeed = diff === 'easy' ? 100 : (diff === 'normal' ? 85 : 60);
    
    flashOverlay.style.opacity = "1";
    setTimeout(() => flashOverlay.style.opacity = "0", 600);

    menuOverlay.style.opacity = "0";
    setTimeout(() => { menuOverlay.style.display = "none"; menuOverlay.style.opacity = "1"; }, 500);
    
    // نمایش دکمه‌ها
    resetBtn.style.display = "flex";
    homeBtn.style.display = "flex";

    inMenu = false;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    
    running = true; gameOverState = false; score = 0;
    hasShield = false; isFrenzy = false; isTimeSlow = false;
    snake = [{x: 300, y: 300}, {x: 275, y: 300}, {x: 250, y: 300}];
    velocity = {x: 25, y: 0}; nextVelocity = {x: 25, y: 0};
    
    particles = []; floatingTexts = [];
    createApple(); spawnItemsLoop();
    comboMultiplier = 1;
    
    lastTime = performance.now();
}

function resetGame() {
    if(inMenu) return; 
    playSound('powerup');
    startGameSequence(difficulty);
}

function backToMenu() {
    if(inMenu) return;
    running = false;
    inMenu = true;
    gameOverState = false;
    
    // UI Update
    resetBtn.style.display = "none";
    homeBtn.style.display = "none";
    menuOverlay.style.display = "flex";
    menuOverlay.style.opacity = "1";
    
    startAutoPlay();
}

let lastTime = 0;
function gameLoop(timestamp) {
    const dt = timestamp - lastTime;
    
    // Render BG
    bgCtx.clearRect(0,0,SCREEN_WIDTH,SCREEN_HEIGHT);
    let head = snake[0] || {x:300, y:300};
    grid.update(head.x, head.y, mouseX, mouseY);
    grid.draw(bgCtx);
    
    // Camera
    if(running) {
        let rotX = (head.y - 300)/40; 
        let rotY = (head.x - 300)/40;
        let scale = 1;
        if(isDashing && !inMenu) scale = 0.98; 
        gameWrapper.style.transform = `scale(${scale}) rotateX(${-rotX}deg) rotateY(${rotY}deg)`;
    }

    if(running && !gameOverState) {
        if(isFrenzy && timestamp > frenzyTimer) isFrenzy = false;
        if(isTimeSlow && timestamp > timeSlowTimer) { 
            isTimeSlow = false; 
            gameWrapper.classList.remove('time-warp-active');
        }

        let speed = baseSpeed;
        if(isFrenzy) speed /= 1.5;
        if(isDashing) speed /= 2;
        if(isTimeSlow) speed *= 2; 

        if(dt >= speed) { 
            if(inMenu) autoPlayAI(); 
            update(); 
            lastTime = timestamp; 
        }
    }
    draw();
    animationId = requestAnimationFrame(gameLoop);
}

function autoPlayAI() {
    let head = snake[0];
    let tx = apple.x; let ty = apple.y;

    if (head.x < tx && velocity.x === 0) nextVelocity = {x: UNIT_SIZE, y: 0};
    else if (head.x > tx && velocity.x === 0) nextVelocity = {x: -UNIT_SIZE, y: 0};
    else if (head.y < ty && velocity.y === 0) nextVelocity = {x: 0, y: UNIT_SIZE};
    else if (head.y > ty && velocity.y === 0) nextVelocity = {x: 0, y: -UNIT_SIZE};

    let nx = head.x + nextVelocity.x;
    let ny = head.y + nextVelocity.y;
    if (nx < 0 || nx >= SCREEN_WIDTH || ny < 0 || ny >= SCREEN_HEIGHT) {
        if(nextVelocity.x !== 0) nextVelocity = {x: 0, y: UNIT_SIZE};
        else nextVelocity = {x: UNIT_SIZE, y: 0};
    }
}

function update() {
    velocity = {...nextVelocity};
    let head = {x: snake[0].x + velocity.x, y: snake[0].y + velocity.y};
    
    let crashed = false;
    if (inMenu || difficulty === 'easy') {
        if(head.x<0) head.x=575; else if(head.x>=600) head.x=0;
        if(head.y<0) head.y=575; else if(head.y>=600) head.y=0;
    } else {
        if(head.x<0 || head.x>=600 || head.y<0 || head.y>=600) crashed = true;
    }
    for(let p of snake) if(head.x === p.x && head.y === p.y) crashed = true;

    if(crashed) {
        if(inMenu) { snake = [{x: 300, y: 300}, {x: 275, y: 300}, {x: 250, y: 300}]; return; }
        if(hasShield) {
            hasShield=false; playSound('powerup');
            createExplosion(head.x, head.y, "#00ffff");
            floatingTexts.push(new FloatingText(translations[currentLang].shield_lost, snake[0].x, snake[0].y, "#00ffff"));
            snake.reverse(); 
            return;
        }
        handleGameOver(); return;
    }
    
    snake.unshift(head);

    if(Math.abs(head.x-apple.x) < 20 && Math.abs(head.y-apple.y) < 20) {
        if(!inMenu) {
            if(Date.now() - lastEatTime < 2500) comboMultiplier++; else comboMultiplier = 1;
            lastEatTime = Date.now();

            let pts = (apple.type==='gold'?3:1) * (isFrenzy?5:1) * comboMultiplier;
            score += pts; playSound('eat');
            createExplosion(head.x, head.y, apple.type==='gold'?'#FFD700':'#ff0055');
            
            let txt = "+"+pts;
            if(comboMultiplier > 1) txt += ` (x${comboMultiplier})`;
            floatingTexts.push(new FloatingText(txt, head.x, head.y-20, "#fff"));
            grid.update(head.x, head.y);
        }
        createApple();
    } else {
        snake.pop();
    }

    if(!inMenu) {
        checkItem(head, items.shield, 'shield', '#00ffff', () => hasShield=true);
        checkItem(head, items.frenzy, 'frenzy', '#ff9900', () => { isFrenzy=true; frenzyTimer = performance.now()+5000; });
        checkItem(head, items.time, 'time', '#ffffff', () => { 
            isTimeSlow=true; timeSlowTimer = performance.now()+5000; 
            gameWrapper.classList.add('time-warp-active');
        });
    }
    
    if(isDashing || inMenu) particles.push(new Particle(snake[snake.length-1].x+12, snake[snake.length-1].y+12, "orange", 2));
}

function checkItem(head, item, key, color, effect) {
    if(item.active && Math.abs(head.x-item.x)<25 && Math.abs(head.y-item.y)<25) {
        item.active=false; playSound('powerup');
        effect();
        floatingTexts.push(new FloatingText(translations[currentLang][key], head.x, head.y-20, color));
        createExplosion(head.x, head.y, color);
    }
}

function draw() {
    ctx.clearRect(0,0,600,600);
    ctx.globalCompositeOperation = 'lighter'; 

    if(running || gameOverState) {
        let ac = apple.type==='gold'?'#FFD700':'#ff0055';
        ctx.shadowBlur=30; ctx.shadowColor=ac; ctx.fillStyle=ac;
        ctx.beginPath(); ctx.arc(apple.x+12, apple.y+12, 10 + Math.sin(Date.now()*0.01)*2, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.shadowBlur=10; ctx.beginPath(); ctx.arc(apple.x+12, apple.y+12, 4, 0, Math.PI*2); ctx.fill();

        if(!inMenu) {
            if(items.shield.active) drawItem(items.shield, "#00ffff");
            if(items.frenzy.active) drawItem(items.frenzy, "#ff9900");
            if(items.time.active) drawItem(items.time, "#ffffff");
        }

        snake.forEach((p, i) => {
            let c = `hsl(${(score*5 + i*5)%360}, 100%, 50%)`;
            if(hasShield) c = `hsl(180, 100%, ${50+Math.sin(Date.now()*0.02)*20}%)`;
            if(isFrenzy) c = `hsl(30, 100%, 50%)`;
            if(isTimeSlow) c = "#fff";
            
            ctx.shadowBlur = i===0?40:20; ctx.shadowColor=c; ctx.fillStyle=i===0?"#fff":c;
            ctx.beginPath(); ctx.roundRect(p.x+1, p.y+1, 23, 23, i===0?6:8); ctx.fill();
            
            ctx.shadowBlur = 0; ctx.fillStyle = "rgba(255,255,255,0.6)";
            ctx.beginPath(); ctx.roundRect(p.x+6, p.y+6, 13, 13, 4); ctx.fill();
        });
    }

    particles.forEach((p,i) => { p.update(); p.draw(ctx); if(p.life<=0) particles.splice(i,1); });
    floatingTexts.forEach((t,i) => { t.update(); t.draw(ctx); if(t.life<=0) floatingTexts.splice(i,1); });

    ctx.globalCompositeOperation = 'source-over';

    if(running && !inMenu) {
        ctx.shadowBlur=0; ctx.fillStyle="white";
        ctx.font = currentLang==='fa'?"24px Lalezar":"20px Orbitron";
        ctx.textAlign = "right";
        let st = `${translations[currentLang].score}: ${score}`;
        if(hasShield) st += " 🛡️";
        if(isFrenzy) st += " 🔥";
        if(isTimeSlow) st += " ⏳";
        ctx.fillText(st, 580, 40);
        if(comboMultiplier > 1) {
            ctx.fillStyle = "#ff00ff";
            ctx.font = "16px Orbitron";
            ctx.fillText(`COMBO x${comboMultiplier}`, 580, 65);
        }
    }
    
    if(gameOverState) {
        ctx.fillStyle = "rgba(0,0,0,0.85)"; ctx.fillRect(0,0,600,600);
        const t = translations[currentLang];
        ctx.shadowBlur=20; ctx.shadowColor="red"; ctx.fillStyle="red";
        ctx.font = currentLang==='fa'?"60px Lalezar":"50px Orbitron"; ctx.textAlign="center";
        ctx.fillText(t.game_over, 300, 280);
        ctx.shadowBlur=0; ctx.fillStyle="white";
        ctx.font = currentLang==='fa'?"30px Lalezar":"24px Orbitron";
        ctx.fillText(`${t.final_score}: ${score}`, 300, 340);
        ctx.fillStyle="#aaa"; ctx.font="16px sans-serif";
        ctx.fillText(t.restart, 300, 400);
    }
}

function drawItem(item, c) {
    ctx.shadowBlur=30; ctx.shadowColor=c; ctx.fillStyle=c;
    ctx.beginPath(); ctx.arc(item.x+12, item.y+12, 8 + Math.sin(Date.now()*0.02)*2, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(item.x+12, item.y+12, 3, 0, Math.PI*2); ctx.fill();
}

function createApple() {
    let valid=false;
    while(!valid) {
        apple.x = Math.floor(Math.random()*24)*25; apple.y = Math.floor(Math.random()*24)*25;
        valid=true; for(let p of snake) if(p.x===apple.x && p.y===apple.y) valid=false;
    }
    apple.type = Math.random()<0.15 ? 'gold' : 'normal';
}

function spawnItemsLoop() {
    if(!running || inMenu) return;
    setTimeout(() => {
        if(running && !inMenu) {
            let rand = Math.random();
            if(rand < 0.33 && !items.shield.active) spawnItem(items.shield);
            else if(rand < 0.66 && !items.frenzy.active) spawnItem(items.frenzy);
            else if(!items.time.active) spawnItem(items.time);
        }
        spawnItemsLoop();
    }, Math.random()*10000 + 10000);
}

function spawnItem(item) {
    let valid=false;
    while(!valid) {
        item.x = Math.floor(Math.random()*24)*25; item.y = Math.floor(Math.random()*24)*25;
        valid=true; for(let p of snake) if(p.x===item.x && p.y===item.y) valid=false;
        if(item.x===apple.x && item.y===apple.y) valid=false;
    }
    item.active=true; setTimeout(() => item.active=false, 8000);
}

function handleGameOver() {
    running = false; gameOverState = true;
    resetBtn.style.display = "none";
    homeBtn.style.display = "none";
    playSound('die');
    if(score > highScore) { highScore = score; localStorage.setItem(`snakeScore_${currentLang}`, highScore); highScoreDisplay.innerText=highScore; }
}

gameWrapper.addEventListener('mousemove', (e) => {
    const rect = gameWrapper.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
});

window.addEventListener("keydown", e => {
    if(gameOverState && e.key==='Enter') { 
        menuOverlay.style.display="flex"; 
        menuOverlay.style.opacity="1";
        startAutoPlay(); 
        return; 
    }
    if(!running) return;
    if(e.code==='Space') isDashing=true;
    const up=velocity.y===-25, down=velocity.y===25, right=velocity.x===25, left=velocity.x===-25;
    switch(e.key) {
        case 'ArrowLeft': if(!right) nextVelocity={x:-25,y:0}; break;
        case 'ArrowUp': if(!down) nextVelocity={x:0,y:-25}; break;
        case 'ArrowRight': if(!left) nextVelocity={x:25,y:0}; break;
        case 'ArrowDown': if(!up) nextVelocity={x:0,y:25}; break;
    }
});
window.addEventListener("keyup", e => { if(e.code==='Space') isDashing=false; });
function handleInput(k) { window.dispatchEvent(new KeyboardEvent('keydown', {'key':k})); }
function handleDash(a) { isDashing=a; }