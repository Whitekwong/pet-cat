"use strict";

function createCompanion(stage, { stopPetting, toast, earn, reward, react, freeGuide }) {
    const { Companion, Lure, menu, traits } = CatCare;
    const get = id => document.getElementById(id);
    const care = get('care'), panel = get('traits'), personality = get('personality');
    const tools = get('tools'), meals = get('meals'), dish = get('dish');
    const mint = get('mint');
    // Reuse the toolbar artwork in the scene so a paw can cover the feather.
    const plume = new Image();
    plume.src = 'data:image/svg+xml,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="144" height="144">' +
        get('plume').innerHTML + '</svg>');
    const guides = {
        pet: freeGuide,
        feed: '点食物投喂，爱吃的有 ♥ 标记<span>按 1 / 2 / 3 选食物，Esc 返回</span>',
        wand: '在圈边逗它拍羽毛，移进圈里引它扑抓<span>方向键移动，空格挥动，Esc 返回</span>',
        sleep: '轻点画面叫醒猫咪，打开声音听呼噜<span>空格也能叫醒</span>'
    };
    const storageKey = 'momo-cat.care.v1';
    let raw;
    try { raw = localStorage.getItem(storageKey); }
    catch { get('noSave').hidden = false; }
    const pet = new Companion(raw);
    const lure = new Lure();
    const pounce = new CatActions.Pounce();
    let tool = pet.sleeping ? 'sleep' : 'pet', eating = 0, lastSave = 0;
    let view, wandView, pointer = null, sweep = 0, target, feather, ring, perch;
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const blocked = () => !panel.hidden || !get('coats').hidden || !get('settings').hidden;

    function save() {
        lastSave = 0;
        try {
            const snapshot = JSON.stringify(pet.save());
            if (snapshot === raw) return;
            // A stale background page must not replace a newer care save on exit.
            if (localStorage.getItem(storageKey) !== raw) {
                get('noSave').textContent = '养成进度已在其他页面更新，请刷新后继续。';
                get('noSave').hidden = false;
                return;
            }
            localStorage.setItem(storageKey, snapshot);
            raw = snapshot;
        }
        catch { get('noSave').hidden = false; }
    }
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

    function vitals() {
        for (const id of ['food', 'energy']) {
            const meter = get(id), value = Math.round(pet[id]);
            if (meter.value !== value || !meter.title) {
                meter.value = value;
                meter.title = value + '%';
                meter.classList.toggle('low', value < 20);
            }
        }
    }
    function showProfiles(open) {
        panel.hidden = !open;
        personality.setAttribute('aria-expanded', open);
        if (open) {
            stopPetting();
            pet.interact();
        }
    }
    function renderTrait() {
        personality.querySelector('b').textContent = pet.profile.name;
        personality.setAttribute('aria-label', '性格 ' + pet.profile.name + '，点击切换');
        for (const [i, button] of Array.from(get('profiles').children).entries()) {
            button.setAttribute('aria-pressed', pet.trait === i);
            meals.children[i + 1].classList.toggle('favorite', pet.trait === i);
        }
    }
    personality.onclick = () => showProfiles(panel.hidden);
    document.addEventListener('pointerdown', e => {
        if (!panel.hidden && !panel.contains(e.target) && !personality.contains(e.target)) showProfiles(false);
    });
    traits.forEach((trait, i) => {
        const button = document.createElement('button');
        button.innerHTML = '<b>' + trait.name + '</b><span>偏爱' + menu[i].name + '</span><small>' + trait.detail + '</small>';
        button.onclick = () => {
            pet.trait = i;
            pet.interact();
            renderTrait();
            save();
            showProfiles(false);
            stage.focus({ preventScroll: true });
            toast(trait.name + '猫最爱吃' + menu[i].name);
        };
        get('profiles').append(button);
    });

    function renderTool() {
        for (const button of tools.children) button.setAttribute('aria-pressed', button.dataset.tool === tool);
        tools.querySelector('[data-tool=sleep] span').textContent = pet.sleeping ? '叫醒' : '睡觉';
        tools.hidden = tool === 'feed';
        meals.hidden = tool !== 'feed';
        get('dream').hidden = !pet.sleeping;
        mint.hidden = tool !== 'pet';
        dish.hidden = !eating;
        get('guide').innerHTML = guides[tool];
        stage.setAttribute('aria-label', { pet: '抚摸猫咪', feed: '喂猫咪', wand: '挥动逗猫棒', sleep: '叫醒猫咪' }[tool]);
        stage.setAttribute('aria-keyshortcuts', { pet: 'Space Enter H R T N', feed: '1 2 3 Escape',
            wand: 'ArrowLeft ArrowRight ArrowUp ArrowDown Space Escape', sleep: 'Space Enter' }[tool]);
    }
    function resetWand() {
        if (!view) return;
        perch = { x: view.width * .19, y: Math.max(72, view.height * .235) };
        if (view.height < 275) perch.x = view.width * .265;
        feather = { ...perch, vx: 0, vy: 0 };
        target = { x: feather.x, y: feather.y };
        // Leave a landing zone in front of the muzzle, clear of the cat's face.
        const w = Math.min(view.w * .90, view.width * .765), h = w * 935 / 1517;
        ring = { x: view.width * .13, y: view.height * .49, r: clamp(w * .084, 28, 74) };
        wandView = { ...view, w, h, x: ring.x + .09 * w, y: ring.y - .484 * h };
        lure.armed = true;
    }
    function release() {
        if (pointer !== null && stage.hasPointerCapture(pointer)) stage.releasePointerCapture(pointer);
        pointer = null;
        sweep = 0;
    }
    function choose(next, focus = true, automatic = false) {
        stopPetting();
        release();
        showProfiles(false);
        get('toast').hidden = true;
        eating = 0;
        pounce.cancel();
        tool = next;
        if (tool === 'sleep') pet.sleep(automatic);
        else pet.wake();
        if (tool === 'wand') resetWand();
        react(0, false);
        renderTool();
        save();
        if (focus) stage.focus({ preventScroll: true });
    }
    for (const button of tools.children) {
        button.onclick = () => choose(tool === button.dataset.tool ? 'pet' : button.dataset.tool);
    }
    get('backToPet').onclick = () => choose('pet');
    mint.onclick = () => {
        if (blocked() || tool !== 'pet' || care.hidden) return;
        const action = pet.catnip();
        if (action) {
            stopPetting();
            stage.focus({ preventScroll: true });
            toast({ rub: '贴着小鱼蹭一蹭', bat: '伸爪拍小鱼！', sniff: '凑近闻闻猫薄荷' }[action]);
        } else toast('小鱼先歇一会儿，' + Math.ceil(pet.cooldown) + ' 秒后再试');
    };

    function award(hearts) {
        vitals();
        save();
        earn(hearts);
        if (view) reward(view.x + .19 * view.w, view.y + .33 * view.h, hearts, true);
    }
    function feed(i) {
        if (tool !== 'feed' || eating || blocked()) return;
        stage.focus({ preventScroll: true });
        const hearts = pet.feed(i);
        if (!hearts) {
            toast('肚子饱啦，来玩逗猫棒吧');
            return;
        }
        eating = 1.65;
        dish.hidden = false;
        get('snack').querySelector('use').setAttribute('href', '#' + menu[i].icon);
        toast((hearts === 2 ? '最爱吃' : '吃到了') + menu[i].name + '，饱腹 ' + Math.round(pet.food) + '%');
        award(hearts);
        react(.5, true);
    }
    menu.forEach((meal, i) => {
        const button = document.createElement('button');
        button.innerHTML = '<svg><use href="#' + meal.icon + '"/></svg>' + meal.name;
        button.title = '饱腹 +' + meal.fill;
        button.onclick = () => feed(i);
        meals.append(button);
    });

    function aim(e) {
        const bounds = stage.getBoundingClientRect();
        sweep = 0;
        target.x = clamp(e.clientX - bounds.left, 16, view.width - 16);
        target.y = clamp(e.clientY - bounds.top, 20, view.height - 20);
    }
    stage.addEventListener('pointerdown', e => {
        if (care.hidden || blocked() || e.target.closest('button,#care') || e.button !== 0 || !view) return;
        if (pet.sleeping) {
            choose('pet');
            e.stopImmediatePropagation();
            e.preventDefault();
        } else if (tool === 'wand' && pointer === null) {
            pointer = e.pointerId;
            stage.setPointerCapture(pointer);
            stage.focus({ preventScroll: true });
            aim(e);
            e.preventDefault();
        }
    });
    stage.addEventListener('pointermove', e => {
        if (tool !== 'wand' || care.hidden || blocked() || !view || e.target.closest('button,#care')) return;
        if (pointer === e.pointerId || (pointer === null && e.pointerType === 'mouse')) aim(e);
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture'])
        stage.addEventListener(type, e => { if (e.pointerId === pointer) release(); });
    window.addEventListener('blur', release);
    document.addEventListener('keydown', e => {
        if (care.hidden) return;
        if (e.key === 'Escape' && !panel.hidden) {
            showProfiles(false);
            personality.focus({ preventScroll: true });
        } else if (e.key === 'Escape' && !blocked() && tool !== 'pet') choose('pet');
        else return;
        e.preventDefault();
        e.stopImmediatePropagation();
    });
    stage.addEventListener('keydown', e => {
        if (care.hidden || e.target !== stage || blocked() || !view) return;
        if (tool === 'pet' && e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            if (!e.repeat) mint.click();
        } else if (tool === 'sleep' && [' ', 'Enter'].includes(e.key)) choose('pet');
        else if (tool === 'feed' && ['1','2','3'].includes(e.key)) {
            if (!e.repeat) feed(Number(e.key) - 1);
        } else if (tool === 'wand' && e.key === ' ') {
            if (!e.repeat && !sweep) sweep = .001;
        } else if (tool === 'wand' && e.key.startsWith('Arrow')) {
            sweep = 0;
            target.x = clamp(target.x + ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft')) * view.width * .06, 16, view.width - 16);
            target.y = clamp(target.y + ((e.key === 'ArrowDown') - (e.key === 'ArrowUp')) * view.height * .08, 20, view.height - 20);
        } else return;
        e.preventDefault();
        e.stopImmediatePropagation();
    });

    function chase(dt) {
        if (sweep) {
            sweep += dt;
            const travel = clamp((Math.abs(sweep - 1.08) - .53) / .55, 0, 1);
            const t = .5 - .5 * Math.cos(travel * Math.PI);
            target.x = ring.x + t * (perch.x - ring.x);
            target.y = ring.y + t * (perch.y - ring.y);
            if (sweep >= 2.16) sweep = 0;
        }
        // A damped spring lets the feathers lag behind the moving rod.
        const f = feather;
        const destination = pounce.pinned ? ring : target;
        const steps = Math.ceil(dt * 90);
        for (let i = 0; i < steps; i++) {
            const h = dt / steps;
            for (const axis of ['x', 'y']) {
                const speed = 'v' + axis;
                f[speed] += ((destination[axis] - f[axis]) * 290 - 26 * f[speed]) * h;
                f[axis] += f[speed] * h;
            }
        }
        if (view.reduced) Object.assign(f, { x: destination.x, y: destination.y, vx: 0, vy: 0 });
        const distance = Math.hypot(f.x - ring.x, f.y - ring.y) / ring.r;
        f.nearby = distance > 1 && distance <= 1.9 && f.x < wandView.x + .08 * wandView.w;
        if (lure.approach(distance) && !pounce.active) {
            if (pet.tired || pet.food < 5) {
                restOrEat();
                return;
            }
            pounce.start(pet.trait);
        }
        // A fly-by should keep the cat tracking, not pull the toy out of the player's hand.
        if (!pounce.advance(dt, lure.armed)) return;
        const hearts = pet.pounce();
        if (!hearts) {
            restOrEat();
            return;
        }
        award(hearts);
        react(0, true, 2);
    }
    function restOrEat() {
        const tired = pet.tired;
        choose(tired ? 'sleep' : 'feed', true, tired);
        toast(tired ? '玩累啦，让我睡一会儿' : '饿啦，想吃' + menu[pet.trait].name);
    }
    function draw(ctx, cat) {
        if (care.hidden || tool !== 'wand') return;
        const f = feather, w = view.width, h = view.height;
        ctx.save();
        ctx.globalAlpha = 1 - pounce.launch;
        ctx.lineWidth = 2;
        ctx.strokeStyle = lure.armed ? '#fff9df' : '#ffce80';
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);
        if (pounce.windup) {
            ctx.beginPath();
            ctx.arc(ring.x, ring.y, ring.r, -Math.PI / 2, (2 * pounce.windup - .5) * Math.PI);
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#fff4b8';
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
        const tipX = Math.min(w * .94, target.x + w * .17), tipY = Math.max(18, target.y - h * .28);
        ctx.shadowColor = '#3a1a1555';
        ctx.shadowOffsetY = 4;
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.moveTo(w + 12, h * .18);
        ctx.quadraticCurveTo((w + tipX) / 2, tipY - .055 * h, tipX, tipY);
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#884d34';
        ctx.lineWidth = clamp(w * .008, 4, 9);
        ctx.stroke();
        ctx.strokeStyle = '#e6a66a';
        ctx.lineWidth *= .54;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        const size = clamp(w * .078, 45, 96) * (view.reduced ? 1 : 1 - .24 * pounce.launch);
        ctx.quadraticCurveTo(f.x + w * .08, f.y, f.x, f.y - size * .27);
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#fff3cd';
        ctx.stroke();
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(clamp(f.vx / w * 28, -48, 48) * Math.PI / 180);
        if (plume.naturalWidth) ctx.drawImage(plume, -size / 2, -size / 2, size, size);
        ctx.restore();
        // Only the part over the toy changes depth. The leg stays behind the face.
        ctx.beginPath();
        ctx.arc(f.x, f.y, size * .54, 0, Math.PI * 2);
        ctx.clip();
        ctx.shadowColor = 'transparent';
        cat.drawPawTip(ctx);
        ctx.restore();
    }
    function tick(dt, cat, holding) {
        if (care.hidden) {
            cat.sleeping = false;
            cat.lean = 0;
            return;
        }
        if (!blocked()) {
            const asleep = pet.sleeping, previous = pet.activity;
            const allowNap = (tool === 'pet' && !holding) || (tool === 'feed' && !eating)
                || (tool === 'wand' && pet.tired && !pounce.active);
            pet.advance(dt, allowNap, tool === 'pet' || tool === 'feed');
            if (!asleep && pet.sleeping) choose('sleep', false, true);
            if (asleep && !pet.sleeping) choose('pet', false);
            if (!previous && pet.activity) stopPetting();
            if (tool === 'wand') chase(dt);
            if (eating) {
                eating = Math.max(0, eating - dt);
                const phase = (1.65 - eating) / 1.65;
                const bite = view.reduced ? 0 : Math.sin(phase * 3 * Math.PI) ** 2;
                get('snack').style.scale = String(1 - .29 * Math.floor(phase * 3));
                dish.style.translate = '0 ' + (bite * 3) + 'px';
                cat.look = eating ? .45 + bite * .32 : 0;
                dish.hidden = !eating;
                if (!eating) pet.groom();
            }
            vitals();
            lastSave += dt;
            if (lastSave >= 6) save();
        }
        cat.sleeping = pet.sleeping;
        cat.lean = !view.reduced && eating ? .012 : 0;
    }
    function positionToy(m) {
        if (care.hidden || mint.hidden) return null;
        const { x, y, w, h, width, height } = view;
        const lift = m.toy;
        const tx = Math.max(26, width * .044, x + w * (.057 + .006 * lift - .018 * m.bat));
        const ty = Math.max(height < 375 ? 71 : 85, y + .484 * h - w * (.204 - .12 * lift + .051 * m.bat));
        mint.style.left = tx + 'px';
        mint.style.top = ty + 'px';
        mint.style.rotate = (-23 + 28 * lift - 32 * m.bat) + 'deg';
        mint.classList.toggle('resting', pet.cooldown > 0 && !pet.activity);
        return { x: (tx - x) / w + .026, y: (ty - y - .484 * h) / w };
    }
    function positionProps(cat) {
        if (care.hidden) return;
        const { x, y, w, h, width, height } = view;
        const point = (u, v, axis) => cat.surface.sample(cat.xy, u, v, axis);
        if (eating) {
            dish.style.left = Math.max(width * .085, x + point(.105, .49, 0) * w) + 'px';
            dish.style.top = Math.min(height * .68, y + point(.16, .63, 1) * h + w * .025) + 'px';
        }
        if (pet.sleeping) {
            get('dream').style.left = Math.max(width * .16, x + point(.18, .49, 0) * w) + 'px';
            get('dream').classList.toggle('still', view.reduced);
        }
    }
    function resize(next) {
        view = next;
        if (tool === 'wand') resetWand();
        get('dream').style.top = Math.max(63, view.height * .24) + 'px';
    }
    renderTrait();
    vitals();
    renderTool();
    care.hidden = false;
    return {
        get catView() {
            if (tool !== 'wand') return view;
            wandView.reduced = view.reduced;
            return wandView;
        },
        get action() {
            if (tool !== 'wand') return { trait: pet.trait, petting: !care.hidden && tool === 'pet' && !blocked(),
                activity: care.hidden ? null : pet.activity, progress: pet.progress };
            return { trait: pet.trait, watching: true, windup: pounce.windup, launch: pounce.launch,
                nearby: feather.nearby, miss: pounce.miss,
                aimX: (feather.x - wandView.x) / wandView.w - .269,
                aimY: (feather.y - ring.y) / wandView.w };
        },
        get canPet() { return tool === 'pet' && panel.hidden; },
        interact() { pet.interact(); },
        petBonus() { return pet.pet(); },
        setActive(active) {
            if (!active) choose('pet', false);
            care.hidden = !active;
            if (active) renderTool();
        },
        resize, tick, draw, positionProps, positionToy
    };
}
