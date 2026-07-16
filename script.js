const loginUI = document.getElementById("loginUI");
const modeSelection = document.getElementById("modeSelection");
const usernameInput = document.getElementById("usernameInput");
const canvas = document.getElementById("gameCanvas");
const resultBox = document.getElementById("resultBox");
let playerName = "Player";

function showModes() {
    if(usernameInput.value.trim() !== "") {
        playerName = usernameInput.value;
    }
    loginUI.style.display = "none";
    modeSelection.style.display = "block";
}

function startBedwars() {
    modeSelection.style.display = "none";
    canvas.style.display = "block";
    runBedwars();
}

function startPvP() {
    modeSelection.style.display = "none";
    canvas.style.display = "block";
    runPvP();
}

function runBedwars() {
    const ctx = canvas.getContext("2d");
    let tick = 0; 
    let dayCycle = 0.9; 
    let rockets = [];
    let birds = Array.from({length: 5}, () => ({x: Math.random()*900, y: 50+Math.random()*100, s: 1+Math.random()*2, f: 0}));
    let balloons = Array.from({length: 2}, () => ({x: Math.random()*900, y: 100+Math.random()*100, s: 0.2+Math.random()*0.3}));
    let fireworks = [];
    let shootingStar = {x: -100, y: -100, active: false};

    const keys = {};
    document.addEventListener("keydown", e => keys[e.key.toLowerCase()] = true);
    document.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);

    let mouse = {x: 0, y: 0, left: false, right: false};
    canvas.addEventListener("mousedown", e => {
        if (e.button === 0) mouse.left = true;
        if (e.button === 2) mouse.right = true;
    });
    canvas.addEventListener("mouseup", e => {
        if (e.button === 0) mouse.left = false;
        if (e.button === 2) mouse.right = false;
    });
    canvas.addEventListener("contextmenu", e => e.preventDefault());
    canvas.addEventListener("mousemove", e => {
        const rect = canvas.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
    });

    const gravity = 0.7, friction = 0.85;

    class Cloud {
        constructor() {
            this.x = Math.random() * 2000 - 1000;
            this.y = Math.random() * 200;
            this.speed = 0.2 + Math.random() * 0.5;
            this.w = 100 + Math.random() * 100;
        }
        update() {
            this.x += this.speed;
            if (this.x > 1500) this.x = -500;
        }
        draw(camX) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
            let cx = this.x - camX * 0.5; 
            ctx.beginPath();
            ctx.arc(cx, this.y, 30, 0, Math.PI * 2);
            ctx.arc(cx + 25, this.y - 15, 35, 0, Math.PI * 2);
            ctx.arc(cx + 55, this.y, 30, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    const clouds = Array.from({ length: 8 }, () => new Cloud());

    class Player {
        constructor(x, y, color, team, name) {
            this.x = x; this.y = y;
            this.w = 30; this.h = 40;
            this.velX = 0; this.velY = 0;
            this.color = color; this.team = team;
            this.name = name;
            this.health = 100; this.onGround = false; this.alive = true;
            this.lastHit = 0;
            this.isHuman = false;
        }
        update(platforms) {
            if (!this.alive) return;
            this.velY += gravity;
            this.x += this.velX;
            this.y += this.velY;
            this.onGround = false;
            if (this.y < 0) { this.y = 0; if (this.velY < 0) this.velY = 0; }
            for (let p of platforms) {
                if (this.x + this.w > p.x && this.x < p.x + p.w &&
                    this.y + this.h > p.y && this.y + this.h < p.y + p.h) {
                    this.y = p.y - this.h;
                    this.velY = 0;
                    this.onGround = true;
                }
            }
            if (this.y > canvas.height + 200) this.respawn();
            this.velX *= friction;
        }
        draw(camX) {
            if (!this.alive) return;
            const px = this.x - camX;
            const py = this.y;
            ctx.fillStyle = "#FFDBAC"; 
            ctx.fillRect(px + 7, py, 16, 14);
            ctx.fillStyle = "#4B2C20";
            ctx.fillRect(px + 7, py, 16, 4);
            ctx.fillStyle = "black";
            ctx.fillRect(px + 10, py + 6, 2, 2); 
            ctx.fillRect(px + 18, py + 6, 2, 2); 

            ctx.fillStyle = "#1a161d";
            ctx.fillRect(px + 5, py + 14, 20, 16); 
            let glintPos = (tick % 120) / 120; 
            let glint = ctx.createLinearGradient(px - 10, py + 4, px + 35, py + 24);
            glint.addColorStop(0, "rgba(148, 0, 211, 0)");
            glint.addColorStop(glintPos, "rgba(220, 150, 255, 0.45)");
            glint.addColorStop(1, "rgba(148, 0, 211, 0)");
            ctx.globalCompositeOperation = "lighter";
            ctx.fillStyle = glint;
            ctx.fillRect(px + 5, py + 14, 20, 16);
            ctx.globalCompositeOperation = "source-over";

            ctx.fillStyle = "#111111"; 
            ctx.fillRect(px + 5, py + 30, 9, 10);
            ctx.fillRect(px + 16, py + 30, 9, 10);
            
            ctx.fillStyle = "white";
            ctx.font = "bold 12px Mojangles";
            ctx.textAlign = "center";
            ctx.fillText(this.name, px + this.w/2, py - 20);
            ctx.fillText(Math.floor(this.health), px + this.w/2, py - 7);
            ctx.textAlign = "start";
        }
        respawn() {
            const bed = beds.find(b => b.team === this.team);
            if (bed && !bed.destroyed) {
                this.health = 100;
                this.x = bed.x; this.y = bed.y - 50;
                this.velX = this.velY = 0;
            } else {
                this.alive = false;
                checkGameOver();
            }
        }
    }
    

    class Platform {
        constructor(x, y, w, h, color="#654321") {
            this.x = x; this.y = y; this.w = w; this.h = h; this.color = color;
        }
        draw(camX) {
            let gradient = ctx.createLinearGradient(this.x - camX, this.y, this.x - camX, this.y + this.h);
            gradient.addColorStop(0, this.color);
            gradient.addColorStop(1, this.color);
            ctx.fillStyle = gradient;
            ctx.fillRect(this.x - camX, this.y, this.w, this.h);
        }
    }

    class Bed {
        constructor(x, y, team, color) {
            this.x = x; this.y = y; this.w = 50; this.h = 18;
            this.team = team; this.color = color; this.health = 100;
            this.destroyed = false;
        }
        draw(camX) {
            if (this.destroyed) return;
            let bx = this.x - camX;
            let by = this.y;

            ctx.fillStyle = "#4a2c10";
            ctx.fillRect(bx + 2, by + 12, 4, 6);
            ctx.fillRect(bx + 44, by + 12, 4, 6);

            ctx.fillStyle = this.color;
            ctx.fillRect(bx, by + 4, 50, 10);

            ctx.fillStyle = "#ecf0f1";
            ctx.fillRect(bx + 2, by, 12, 6);

            ctx.fillStyle = "rgba(0,0,0,0.2)";
            ctx.fillRect(bx, by + 10, 50, 2);
        }
    }

    const beds = [
        new Bed(210, 382, "red", "#c0392b"),
        new Bed(1010, 382, "blue", "#2980b9"),
        new Bed(1810, 382, "green", "#27ae60"),
        new Bed(-590, 382, "yellow", "#f1c40f")
    ];

    const platforms = [
        new Platform(200, 400, 150, 20, "#c0392b"),
        new Platform(1000, 400, 150, 20, "#2980b9"),
        new Platform(1800, 400, 150, 20, "#27ae60"),
        new Platform(-600, 400, 150, 20, "#f1c40f")
    ];

    const namePool = ["RagePanther01", "_NightFighter__", "Hitman", "Zig01", "Op", "Megatrodon", "Faah", "Jack", "Leo"];
    const shuffled = namePool.sort(() => 0.5 - Math.random());

    const randomIndex = Math.floor(Math.random() * 4);
    const players = [
        new Player(220, 360, "red", "red", shuffled[3]), 
        new Player(1020, 360, "blue", "blue", shuffled[0]),
        new Player(1820, 360, "green", "green", shuffled[1]),
        new Player(-580, 360, "yellow", "yellow", shuffled[2])
    ];

    let player = players[randomIndex];
    player.name = playerName;
    player.isHuman = true;

    let blocks = [];

    function placeBlock() { 
        const size = 20;
        const sx = Math.floor((mouse.x + camX) / size) * size;
        const sy = Math.floor(mouse.y / size) * size;
        const dist = Math.hypot((player.x + player.w/2) - (sx + size/2), (player.y + player.h/2) - (sy + size/2));
        
        if (dist <= 200) {
            const exists = blocks.some(b => b.x === sx && b.y === sy);
            const onBase = platforms.some(p => sx < p.x + p.w && sx + size > p.x && sy < p.y + p.h && sy + size > p.y);
            
            if (!exists && !onBase) {
                blocks.push(new Platform(sx, sy, size, size, 
                    player.color === "red" ? "#c0392b" : 
                    player.color === "blue" ? "#2980b9" : 
                    player.color === "green" ? "#27ae60" : "#f1c40f"));
            }
        }
    }

    function breakBlock() {
        const size = 20;
        const sx = Math.floor((mouse.x + camX) / size) * size;
        const sy = Math.floor(mouse.y / size) * size;
        const dist = Math.hypot((player.x + player.w/2) - (sx + size/2), (player.y + player.h/2) - (sy + size/2));
        
        if (dist <= 200) {
            for (let i = 0; i < blocks.length; i++) {
                if (blocks[i].x === sx && blocks[i].y === sy) {
                    blocks.splice(i, 1);
                    break;
                }
            }
        }
    }

    function tryBreakBed(attacker) {
        for (let bed of beds) {
            if (bed.destroyed || bed.team === attacker.team) continue;
            if (Math.hypot(attacker.x - bed.x, attacker.y - bed.y) < 60) { 
                for (let i = blocks.length - 1; i >= 0; i--) {
                    if (Math.hypot(attacker.x - blocks[i].x, attacker.y - blocks[i].y) < 50) {
                        blocks.splice(i, 1);
                        return; 
                    }
                }
                bed.health -= 2; 
                if (bed.health <= 0 && !bed.destroyed) { bed.destroyed = true; checkGameOver(); }
            }
        }
    }

    function attack(attacker, target) {
        if (!attacker.alive || !target.alive) return;
        const now = Date.now();
        if (now - attacker.lastHit < 500) return;
        if (Math.hypot(attacker.x - target.x, attacker.y - target.y) < 60) {
            target.health -= 10;
            target.velY = -8;
            target.velX = (attacker.x - target.x) > 0 ? -5 : 5;
            attacker.lastHit = now;
            if (target.health <= 0) target.respawn();
        }
    }

    function checkGameOver() {
        const myBed = beds.find(b => b.team === player.team);
        const otherAlive = players.filter(p => p.team !== player.team && p.alive).length;
        if (!player.alive && myBed.destroyed) showResult("YOU LOSE");
        else if (otherAlive === 0 && player.alive) showResult("YOU WIN");
    }

    function showResult(text) {
        resultBox.innerText = text;
        resultBox.style.display = "block";
        setTimeout(() => location.reload(), 5000);
    }

    function smartAI(p) {
        if (!p.alive) return;
        const myBed = beds.find(b => b.team === p.team);
        const enemies = players.filter(pl => pl !== p && pl.alive);
        if (!myBed.destroyed && tick % 60 === 0) {
            const surroundingBlocks = blocks.filter(b => Math.hypot(b.x - myBed.x, b.y - myBed.y) < 60).length;
            if (surroundingBlocks < 3) {
                blocks.push(new Platform(myBed.x + (Math.random()*40-20), myBed.y - 10, 20, 20, myBed.color));
            }
        }
        let closestEnemy = enemies.sort((a, b) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(p.x - b.x, p.y - b.y))[0];
        if (!closestEnemy) return;
        const targetBed = beds.find(b => b.team === closestEnemy.team);
        let goalX = (targetBed && !targetBed.destroyed) ? targetBed.x : closestEnemy.x;
        const distToEnemy = Math.hypot(p.x - closestEnemy.x, p.y - closestEnemy.y);
        if (p.health < 40 && distToEnemy < 150) {
            p.velX = (p.x < closestEnemy.x) ? -3 : 3;
        } else if (distToEnemy < 80) {
            p.velX = (tick % 40 < 20) ? 3.5 : -3.5;
            attack(p, closestEnemy);
        } else {
            p.velX = goalX < p.x ? -3 : 3;
        }
        if (p.onGround && (Math.random() < 0.02 || (distToEnemy < 100 && closestEnemy.y < p.y - 20))) p.velY = -13;
        if (distToEnemy < 70 || (targetBed && Math.hypot(p.x - targetBed.x, p.y - targetBed.y) < 70)) {
            tryBreakBed(p);
        }
    }

    let camX = 0;

    function update() {
        tick++;
        if (tick % 420 === 0) rockets.push({x: Math.random()*canvas.width, y: canvas.height, s: 4+Math.random()*2});
        if (Math.random() < 0.005 && !shootingStar.active) shootingStar = {x: Math.random()*900, y: 0, s: 15, active: true};

        if (player.alive) {
            if (keys["a"]) player.velX = -4;
            if (keys["d"]) player.velX = 4;
            if (keys[" "] && player.onGround) player.velY = -14;
            if (keys["f"]) players.forEach(p => p !== player && attack(player, p));
            if (keys["e"]) tryBreakBed(player);
        }
        if (mouse.left) placeBlock();
        if (mouse.right) breakBlock();
        for (let p of players) { p.update([...platforms, ...blocks]); if (!p.isHuman) smartAI(p); }
        clouds.forEach(c => c.update());
        camX += ((player.x - canvas.width / 2) - camX) * 0.1;
        checkGameOver();
    }

    function draw() {
        ctx.fillStyle = "#000814";
        ctx.fillRect(0,0,canvas.width,canvas.height);

        if (shootingStar.active) {
            ctx.strokeStyle = "white"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(shootingStar.x, shootingStar.y);
            ctx.lineTo(shootingStar.x - 40, shootingStar.y - 40); ctx.stroke();
            shootingStar.x += shootingStar.s; shootingStar.y += shootingStar.s;
            if (shootingStar.y > 500) shootingStar.active = false;
        }

        birds.forEach(b => {
            b.x = (b.x + b.s) % 900; b.f += 0.2; let wing = Math.sin(b.f) * 5;
            ctx.strokeStyle = "white"; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x-5, b.y+wing);
            ctx.moveTo(b.x, b.y); ctx.lineTo(b.x+5, b.y+wing); ctx.stroke();
        });

        balloons.forEach(b => {
            b.x = (b.x + b.s) % 900; ctx.fillStyle = "#e74c3c"; ctx.beginPath(); ctx.arc(b.x, b.y, 15, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle = "#34495e"; ctx.fillRect(b.x-5, b.y+20, 10, 8);
        });

        rockets.forEach((r, i) => {
            r.y -= r.s; let grad = ctx.createLinearGradient(r.x, r.y, r.x+10, r.y);
            grad.addColorStop(0, "#bdc3c7"); grad.addColorStop(1, "#2c3e50");
            ctx.fillStyle = grad; ctx.fillRect(r.x, r.y, 10, 30);
            ctx.fillStyle = tick % 4 === 0 ? "#f1c40f" : "#e67e22";
            ctx.beginPath(); ctx.moveTo(r.x, r.y+30); ctx.lineTo(r.x+5, r.y+45); ctx.lineTo(r.x+10, r.y+30); ctx.fill();
            if (r.y < -50) rockets.splice(i, 1);
        });

        if (tick % 60 === 0) fireworks.push({x: Math.random()*900, y: 100+Math.random()*100, r: 0, c: `hsl(${Math.random()*360}, 100%, 50%)`});
        fireworks.forEach((f, i) => {
            f.r += 2; ctx.strokeStyle = f.c; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI*2); ctx.stroke();
            if (f.r > 50) fireworks.splice(i, 1);
        });

        clouds.forEach(c => c.draw(camX));
        for (let p of [...platforms, ...blocks]) p.draw(camX);
        for (let b of beds) b.draw(camX);
        for (let p of players) p.draw(camX);
        
        ctx.fillStyle = "white"; ctx.font = "14px Mojangles"; ctx.fillText("Team Status:", 20, 30);
        beds.forEach((b, i) => {
            const teamPlayer = players.find(p => p.team === b.team);
            const teamAlivePlayers = players.filter(p => p.team === b.team && p.alive).length;
            ctx.fillText(`${teamPlayer.name} - [${b.team.toUpperCase()}]: Bed ${b.destroyed ? "❌" : "✅"} | Players: ${teamAlivePlayers}`, 20, 50 + i*20);
        });
        ctx.fillText("A/D=Move  Space=Jump  F=Attack  E=Break Bed/Blocks",10,canvas.height-10);
    }

    function loop() { update(); draw(); requestAnimationFrame(loop); }
    loop();
}

function runPvP() {
    const ctx = canvas.getContext("2d");
    let tick = 0; 
    let dayCycle = 0.9; 
    let rockets = [];
    let birds = Array.from({length: 5}, () => ({x: Math.random()*900, y: 50+Math.random()*100, s: 1+Math.random()*2, f: 0}));
    let fireworks = [];
    let shootingStar = {x: -100, y: -100, active: false};

    const keys = {};
    document.addEventListener("keydown", e => keys[e.key.toLowerCase()] = true);
    document.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);

    let mouse = {x: 0, y: 0, left: false, right: false};
    canvas.addEventListener("mousedown", e => {
        if (e.button === 0) mouse.left = true;
        if (e.button === 2) mouse.right = true;
    });
    canvas.addEventListener("mouseup", e => {
        if (e.button === 0) mouse.left = false;
        if (e.button === 2) mouse.right = false;
    });
    canvas.addEventListener("contextmenu", e => e.preventDefault());
    canvas.addEventListener("mousemove", e => {
        const rect = canvas.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
    });

    const gravity = 0.7, friction = 0.85;

    class Cloud {
        constructor() {
            this.x = Math.random() * 2000 - 1000;
            this.y = Math.random() * 200;
            this.speed = 0.2 + Math.random() * 0.5;
            this.w = 100 + Math.random() * 100;
        }
        update() {
            this.x += this.speed;
            if (this.x > 1500) this.x = -500;
        }
        draw(camX) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.1)"; 
            let cx = this.x - camX * 0.5; 
            ctx.beginPath();
            ctx.arc(cx, this.y, 30, 0, Math.PI * 2);
            ctx.arc(cx + 25, this.y - 15, 35, 0, Math.PI * 2);
            ctx.arc(cx + 55, this.y, 30, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    const clouds = Array.from({ length: 8 }, () => new Cloud());

    class Player {
        constructor(x, y, color, team, name) {
            this.x = x; this.y = y;
            this.w = 30; this.h = 40;
            this.velX = 0; this.velY = 0;
            this.color = color; this.team = team;
            this.name = name;
            this.health = 100; this.onGround = false; this.alive = true;
            this.lastHit = 0;
            this.isHuman = false;
        }
        update(platforms) {
            if (!this.alive) return;
            this.velY += gravity;
            this.x += this.velX;
            this.y += this.velY;
            this.onGround = false;
            for (let p of platforms) {
                if (this.x + this.w > p.x && this.x < p.x + p.w &&
                    this.y + this.h > p.y && this.y + this.h < p.y + p.h) {
                    this.y = p.y - this.h;
                    this.velY = 0;
                    this.onGround = true;
                }
            }
            if (this.y > canvas.height + 500) this.respawn();
            this.velX *= friction;
        }
        draw(camX) {
            if (!this.alive) return;
            const px = this.x - camX;
            const py = this.y;

            const isAttacking = (Date.now() - this.lastHit < 200);
            const swordAngle = isAttacking ? Math.sin(tick * 0.6) * 1.8 : Math.sin(tick * 0.1) * 0.2;
            const handX = this.velX >= 0 ? px + 25 : px + 5;
            const handY = py + 25;

            ctx.save();
            ctx.translate(handX, handY);
            ctx.rotate(this.velX >= 0 ? swordAngle : -swordAngle - Math.PI);
            ctx.fillStyle = "#5d4037"; ctx.fillRect(0, -2, 8, 4);
            ctx.fillStyle = "#f1c40f"; ctx.fillRect(8, -6, 3, 12);
            let bladeGrad = ctx.createLinearGradient(11, 0, 38, 0);
            bladeGrad.addColorStop(0, "#bdc3c7"); bladeGrad.addColorStop(1, "#ecf0f1");
            ctx.fillStyle = bladeGrad;
            ctx.beginPath(); ctx.moveTo(11, -3); ctx.lineTo(38, 0); ctx.lineTo(11, 3); ctx.fill();
            ctx.restore();

            ctx.fillStyle = "#FFDBAC"; ctx.fillRect(px + 7, py, 16, 14);
            ctx.fillStyle = "#4B2C20"; ctx.fillRect(px + 7, py, 16, 4);
            ctx.fillStyle = "black"; ctx.fillRect(px + 10, py + 6, 2, 2); ctx.fillRect(px + 18, py + 6, 2, 2); 
            ctx.fillStyle = this.color; ctx.fillRect(px + 5, py + 14, 20, 16); 
            ctx.fillStyle = "#111111"; ctx.fillRect(px + 5, py + 30, 9, 10); ctx.fillRect(px + 16, py + 30, 9, 10);
            ctx.fillStyle = "white"; ctx.font = "bold 12px Mojangles"; ctx.textAlign = "center";
            ctx.fillText(this.name, px + this.w/2, py - 20);
            ctx.fillText(Math.floor(this.health), px + this.w/2, py - 7);
        }
        respawn() {
            this.health = 100;
            this.x = 450; this.y = 100;
            this.velX = 0; this.velY = 0;
        }
    }

    class Platform {
        constructor(x, y, w, h, color="#c0392b") {
            this.x = x; this.y = y; this.w = w; this.h = h; this.color = color;
        }
        draw(camX) {
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x - camX, this.y, this.w, this.h);
            ctx.strokeStyle = "rgba(0,0,0,0.3)";
            ctx.strokeRect(this.x - camX, this.y, this.w, this.h);
        }
    }

    const platforms = [new Platform(150, 400, 600, 20, "#2c3e50")];
    const players = [
        new Player(360, 350, "#e74c3c", "red", "Bot"),
        new Player(510, 350, "#3498db", "blue", playerName)
    ];

    let player = players[1];
    player.isHuman = true;
    player.name = playerName;
    let blocks = [];
    
    window.player = player;
    window.players = players;
    window.blocks = blocks;


    function placeBlock(p, isBot = false, customX, customY) { 
        const size = 20;
        const sx = isBot ? Math.floor(customX / size) * size : Math.floor((mouse.x + camX) / size) * size;
        const sy = isBot ? Math.floor(customY / size) * size : Math.floor(mouse.y / size) * size;
        
        const dist = Math.hypot((p.x + 15) - (sx + 10), (p.y + 20) - (sy + 10));
        if (dist <= 250) { 
            if (!blocks.some(b => b.x === sx && b.y === sy) && !platforms.some(pl => sx < pl.x + pl.w && sx + size > pl.x && sy < pl.y + pl.h && sy + size > pl.y)) {
                blocks.push(new Platform(sx, sy, size, size, p.color));
            }
        }
    }

    function breakBlock() {
        const size = 20;
        const sx = Math.floor((mouse.x + camX) / size) * size;
        const sy = Math.floor(mouse.y / size) * size;
        for (let i = 0; i < blocks.length; i++) {
            if (blocks[i].x === sx && blocks[i].y === sy) { blocks.splice(i, 1); break; }
        }
    }

    function attack(attacker, target) {
        if (!attacker.alive || !target.alive) return;
        if (Date.now() - attacker.lastHit < 400) return;
        if (Math.hypot(attacker.x - target.x, attacker.y - target.y) < 75) {
            target.health -= 12;
            target.velY = -7; target.velX = (attacker.x - target.x) > 0 ? -9 : 9;
            attacker.lastHit = Date.now();
            if (target.health <= 0) target.alive = false;
        }
    }

    function smartAI(p) {
        if (!p.alive) return;
        let target = player;
        p.velX = target.x < p.x ? -3.8 : 3.8;
        if (tick % 10 === 0 && !p.onGround) {
            placeBlock(p, true, p.x, p.y + 40);
        }
        if (Math.hypot(p.x - target.x, p.y - target.y) < 70) attack(p, target);
        if (p.onGround && (target.y < p.y - 30 || Math.random() < 0.02)) p.velY = -12;
    }

    let camX = 0;

    function update() {
        tick++;
        if (tick % 300 === 0) rockets.push({x: Math.random()*900, y: 500, s: 5});
        if (player.alive) {
            if (keys["a"]) player.velX = -5.5;
            if (keys["d"]) player.velX = 5.5;
            if (keys[" "] && player.onGround) player.velY = -14;
            if (keys["f"]) attack(player, players[0]);
        }
        if (mouse.left) placeBlock(player);
        if (mouse.right) breakBlock();
        for (let p of players) { p.update([...platforms, ...blocks]); if (!p.isHuman) smartAI(p); }
        clouds.forEach(c => c.update());
        camX += ((player.x - canvas.width / 2) - camX) * 0.1;
        if (!player.alive) showResult("DEFEATED"); else if (!players[0].alive) showResult("VICTORY");
    }

    function showResult(text) {
        resultBox.innerText = text; resultBox.style.display = "block";
        setTimeout(() => location.reload(), 4000);
    }

    function draw() {
        ctx.fillStyle = "#000814"; ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.fillStyle = "#ecf0f1"; ctx.beginPath(); ctx.arc(750, 80, 30, 0, Math.PI*2); ctx.fill();

        if (Math.random() < 0.005 && !shootingStar.active) shootingStar = {x: Math.random()*900, y: 0, s: 15, active: true};
        if (shootingStar.active) {
            ctx.strokeStyle = "white"; ctx.beginPath(); ctx.moveTo(shootingStar.x, shootingStar.y);
            ctx.lineTo(shootingStar.x - 40, shootingStar.y - 40); ctx.stroke();
            shootingStar.x += shootingStar.s; shootingStar.y += shootingStar.s;
            if (shootingStar.y > 500) shootingStar.active = false;
        }

        birds.forEach(b => {
            b.x = (b.x + b.s) % 900; b.f += 0.2;
            ctx.strokeStyle = "white"; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x-5, b.y+Math.sin(b.f)*5); ctx.stroke();
        });

        if (tick % 60 === 0) fireworks.push({x: Math.random()*900, y: 100+Math.random()*100, r: 0, c: `hsl(${Math.random()*360}, 100%, 50%)`});
        fireworks.forEach((f, i) => {
            f.r += 2.5; ctx.strokeStyle = f.c; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI*2); ctx.stroke();
            if (f.r > 60) fireworks.splice(i, 1);
        });

        clouds.forEach(c => c.draw(camX));
        for (let p of [...platforms, ...blocks]) p.draw(camX);
        for (let p of players) p.draw(camX);
        
        ctx.fillStyle = "white"; ctx.font = "14px Mojangles"; 
        ctx.fillText("PvP Duel: Left Click to Bridge/Place Unlimited Blocks", 10, canvas.height-15);
    }

    function loop() { update(); draw(); requestAnimationFrame(loop); }
    loop();
}
