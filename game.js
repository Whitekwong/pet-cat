/* Interaction adapted from zubu, https://pet-the-cat.pages.dev/ */
(() => {
    "use strict";
    const stage = document.querySelector('.stage'), scene = document.querySelector('#scene');
    const viewer = document.querySelector('main'), retry = document.querySelector('#retry');
    const soundButton = document.querySelector('#sound'), expand = document.querySelector('#full');
    const themeButton = document.querySelector('#night'), notice = document.querySelector('#status');
    let moonlit = false;
    themeButton.onclick = () => {
        moonlit = !moonlit;
        document.documentElement.classList.toggle('night', moonlit);
        themeButton.setAttribute('aria-pressed', moonlit);
        themeButton.querySelector('use').setAttribute('href', moonlit ? '#sun' : '#moon');
        document.querySelector('meta[name="theme-color"]').content = moonlit ? '#101722' : '#fbf5ec';
        if (ready)
            paint(.001);
    };
    const ctx = scene.getContext('2d', { alpha: false });
    const layer = document.createElement('canvas'), shadow = document.createElement('canvas');
    const shadowCtx = shadow.getContext('2d');
    const handChange = new HandChange(), posedHand = new HandLayer(), blendLayer = document.createElement('canvas');
    const blendCtx = blendLayer.getContext('2d', { alpha: false });
    const cat = new OverheadCat(layer), purr = new Purr();
    let hand, tailHand;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const motionChoice = document.querySelector('#motion');
    try {
        const saved = localStorage.getItem('momo-cat.motion');
        if (saved === 'full' || saved === 'reduce') motionChoice.value = saved;
    } catch { }
    const reducedMotion = () => motionChoice.value === 'system' ? reduce.matches : motionChoice.value === 'reduce';
    function labelMotion() {
        motionChoice.options[0].textContent = reduce.matches ? '跟随系统（减少）' : '跟随系统（完整）';
    }
    labelMotion();
    reduce.addEventListener('change', labelMotion);
    motionChoice.onchange = () => {
        try { localStorage.setItem('momo-cat.motion', motionChoice.value); }
        catch { notice.textContent = '动作设置仅在本次有效。'; }
    };
    const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
    const follow = (a, b, dt, seconds) => a + (b - a) * -Math.expm1(-dt / seconds);
    const smooth = t => t * t * (3 - 2 * t);
    const heldPressure = .90;
    const home = { u: .40, v: .555 };
    let view, room, ready = false, last = 0, keyboard = false, keyTime = 0;
    let pointer = null, down = false, over = false, force = null;
    let mode = 'rest', age = 0, origin = { ...home }, startHeight = 0, retreat = 0;
    let pad = { ...home }, target = { ...home }, altitude = 0, pressure = heldPressure, vx = 0, vy = 0, tuck = 0;
    let lastPointer = null;
    let passedTip = false, tailAnchor = false, area = 'back', keyTailStart = null, edgePointer = null, edgeMoved = false;
    let operator = null, previousInput = null, returningToBody = false;
    let catScale = 1;
    const size = document.querySelector('#size'), widthInput = document.querySelector('#width');
    const panel = document.querySelector('#settings'), adjust = document.querySelector('#adjust');
    const activities = createActivities(stage, () => { if (ready) end(); }, async coat => {
        const [body, tail] = await Promise.all(['body', 'tail'].map(name => loadModelLayer(name, coat)));
        end();
        setFur(body, tail, coat);
        layout();
    }, (direction, happy, combo) => {
        cat.look = direction;
        if (happy) cat.delight = 1;
        if (combo) purr.chime(combo);
    });
    function setFur(body, tail, coat = activities.coat) {
        cat.coat = coat;
        cat.setCat(body, tail, Math.max(850, Math.min(1152, Math.round(view.baseW * view.dpr))));
    }
    function setOpen(open) {
        panel.hidden = !open;
        adjust.setAttribute('aria-expanded', String(open));
    }
    function applySize() {
        catScale = Number(size.value) / 100;
        cat.setThickness(1.10 * Number(widthInput.value) / 100);
        for (const input of [size, widthInput])
            input.labels[0].querySelector('output').value = input.value + '%';
        layout();
    }
    adjust.onclick = () => setOpen(panel.hidden);
    for (const input of [size, widthInput])
        input.addEventListener('input', applySize);
    document.querySelector('#reset').onclick = () => { size.value = widthInput.value = '100'; applySize(); };
    document.addEventListener('pointerdown', e => {
        if (!panel.contains(e.target) && !adjust.contains(e.target))
            setOpen(false);
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !panel.hidden) {
            setOpen(false);
            adjust.focus();
        }
    });
    function layout() {
        const r = stage.getBoundingClientRect();
        if (r.width < 1 || r.height < 1)
            return;
        const dpr = Math.min(devicePixelRatio || 1, 1.7, 2350 / Math.max(r.width, r.height));
        const topCrop = Number(getComputedStyle(stage).getPropertyValue('--top-crop'));
        const framedHeight = r.height / (1 - topCrop);
        const zoom = Math.max(r.width / 1517, framedHeight / 935);
        const roomW = 1517 * zoom, roomH = 935 * zoom, roomX = (r.width - roomW) / 2;
        const roomY = (framedHeight - roomH) / 2 - (framedHeight - r.height);
        const scale = catScale;
        // Reserve space for the ears and the forward lunge at the largest sizes.
        const baseW = Math.min(roomW, r.width * (1 + .04 * clamp((1.25 - scale) / .20))) * .831;
        const baseH = baseW * 935 / 1517;
        const w = baseW * scale, h = baseH * scale;
        const x = Math.max(-.041 * w, r.width * .006 + (baseW - w) * .46);
        const y = roomY + (roomH - baseH) * .49 + (baseH - h) * .51;
        const kittenAmount = clamp((.86 - scale) / (.86 - .65));
        const upperNeckExtra = kittenAmount * clamp(baseW * .062, 24, 44) / w;
        view = { width: r.width, height: r.height, dpr, x, y, w, h, roomX, roomY, roomW, roomH, baseW, kitten: scale <= .79,
            upperNeckExtra, handWidth: baseW * .895 };
        activities.resize(view);
        const sw = Math.round(r.width * dpr), sh = Math.round(r.height * dpr);
        if (scene.width !== sw || scene.height !== sh) {
            scene.width = sw;
            scene.height = sh;
            shadow.width = Math.max(1, Math.round(r.width * .28));
            shadow.height = Math.max(1, Math.round(r.height * .28));
        }
        if (ready) {
            reprojectPointer();
            paint(.001);
        }
    }
    applySize();
    new ResizeObserver(layout).observe(stage);
    function reset() {
        handChange.reset();
        passedTip = false;
        tailAnchor = false;
        returningToBody = false;
        area = 'back';
        keyTailStart = null;
        edgePointer = null;
        edgeMoved = false;
        operator = null;
        previousInput = null;
        pointer = null;
        down = true;
        keyboard = false;
        mode = 'rest';
        pad = { ...home };
        target = { ...home };
        tuck = 0;
        lastPointer = null;
        force = null;
        pressure = heldPressure;
        altitude = 0;
        vx = 0;
        vy = 0;
        setOver(true);
    }
    const tower = new Image();
    tower.src = 'assets/tower.svg';
    async function init() {
        retry.hidden = true;
        try {
            const [background, open, grip, body, tail] = await Promise.all(['room', 'hand', 'grip', 'body', 'tail']
                .map(name => loadModelLayer(name, activities.coat)));
            await tower.decode();
            room = background;
            hand = new OverheadHand().load(open);
            tailHand = new TailHand().load(grip);
            setFur(body, tail);
            reset();
            if (!activities.canPet) end();
            ready = true;
            stage.dataset.ready = 'true';
            layout();
        }
        catch (error) {
            retry.hidden = false;
            notice.textContent = '猫咪未能加载，请点击重试。';
            console.error('无法载入猫咪', error);
        }
    }
    retry.onclick = init;
    function setOver(value) { over = value; stage.dataset.over = String(value); stage.dataset.pressed = String(down && value); }
    function point(e) {
        const r = stage.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        return { u: (x - view.x) / view.w, v: (y - view.y) / view.h };
    }
    function track(p) {
        const previous = mode;
        if (previous !== 'stroke') {
            pad = { ...p };
            previousInput = operator;
            vx = 0;
            vy = 0;
            tuck = 0;
            if (previous !== 'rest') {
                altitude = .77;
                pressure = 0;
            }
        }
        target = p;
        mode = 'stroke';
    }
    function withdraw() {
        activities.release();
        if (mode === 'away' || mode === 'withdraw')
            return;
        mode = 'withdraw';
        age = 0;
        origin = { ...pad };
        startHeight = altitude;
        retreat = (view.height - view.y) / view.h + .36;
    }
    function reachBody(p, holding) {
        const w = view.w;
        const margin = holding ? clamp(w * .087, 34, 72) : clamp(w * .05, 21, 44);
        const upper = holding ? clamp(w * .17, 58, 149) : clamp(w * .125, 43, 112);
        return cat.reach(p, margin / w, upper / w, true, view.upperNeckExtra);
    }
    function tailPickup(p, fromBody) {
        const tail = cat.tail, w = view.w;
        const margin = (fromBody ? clamp(w * .087, 34, 72) : clamp(w * .05, 21, 44)) / w;
        if (fromBody && p.u <= tail.point(.54, true).u + .018) {
            const near = tail.closest(p.u, p.v, cat.tailBase.at, .54);
            const above = clamp((near.v - p.v) * (935 / 1517) / Math.max(.001, near.distance));
            const upper = Math.min(.17, clamp(w * .17, 58, 149) / w);
            const lower = Math.min(.103, margin * 1.20);
            if (near.distance <= near.radius + lower + (upper - lower) * smooth(above))
                return near;
        }
        const near = tail.closest(p.u, p.v);
        const directReach = fromBody ? Math.min(.087, margin) : Math.min(.05, margin * .70);
        if (near.at <= .075 || near.distance > near.radius + directReach)
            return null;
        if (!cat.unmap(p.u, p.v).zone)
            return near;
        if (near.at < .27 && near.distance < near.radius + .002 && cat.outline.near(cat, p.u, p.v).distance < .018)
            return near;
        return null;
    }
    function route(p) {
        const fromBody = over && mode === 'stroke' && area !== 'tail';
        edgePointer = null;
        edgeMoved = true;
        operator = { u: p.u, v: p.v };
        const tail = cat.tail;
        const baseX = cat.tailBaseX(), leftOfBase = p.u < baseX;
        if (leftOfBase && (tail.stroke || tailAnchor || passedTip)) {
            if (tail.stroke)
                previousInput = operator;
            tail.release();
            returningToBody = true;
            passedTip = false;
        }
        if (passedTip) {
            const hit = tail.closest(p.u, p.v);
            if (!cat.unmap(p.u, p.v).zone && !(tail.releaseAge > .18 && hit.at > .08 && hit.distance < hit.radius)) {
                setOver(false);
                if (mode !== 'tail-open')
                    withdraw();
                return;
            }
            passedTip = false;
        }
        if (!tail.stroke && p.u >= baseX + (returningToBody ? .014 : 0)) {
            const near = tailPickup(p, fromBody);
            if (near) {
                tail.grab(p, near, fromBody);
                tailAnchor = true;
                returningToBody = false;
                if (fromBody)
                    previousInput = tail.gripPoint();
            }
        }
        if (tail.stroke) {
            tail.drag(p, force ?? .6);
            area = 'tail';
            setOver(true);
            track(tail.gripPoint());
            return;
        }
        const contact = reachBody(p, over);
        if (!contact) {
            setOver(false);
            withdraw();
            return;
        }
        area = contact.zone;
        edgePointer = contact.snapped ? p : null;
        setOver(true);
        track(contact);
    }
    function reprojectPointer() {
        if (!lastPointer || keyboard || (!down && !over))
            return;
        route(point(lastPointer));
        if (mode === 'stroke')
            pad = { ...target };
    }
    window.addEventListener('scroll', reprojectPointer, { passive: true });
    function handle(e) {
        down = true;
        lastPointer = { clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType };
        const sensed = e.pressure > 0 && (e.pointerType === 'pen' || (e.pointerType === 'touch' && Math.abs(e.pressure - .5) > .018));
        force = sensed ? clamp(e.pressure) : null;
        route(point(lastPointer));
        if (mode === 'stroke' && over)
            activities.stroke(area, area === 'tail' ? operator : target);
    }
    function end() {
        activities.release();
        cat.tail.release();
        passedTip = false;
        pointer = null;
        down = false;
        keyboard = false;
        lastPointer = null;
        edgePointer = null;
        setOver(false);
        withdraw();
    }
    for (const type of ['pointerenter', 'pointermove'])
        stage.addEventListener(type, e => {
            if (!ready || !activities.canPet || keyboard || e.target.closest('button,#care') || (pointer !== null && pointer !== e.pointerId))
                return;
            if (e.pointerType !== 'touch' || pointer === e.pointerId)
                handle(e);
        });
    stage.addEventListener('pointerdown', e => {
        if (!ready || !activities.canPet || pointer !== null || e.target.closest('button,#care') || e.button !== 0)
            return;
        keyboard = false;
        if (e.pointerType !== 'mouse') {
            pointer = e.pointerId;
            try {
                stage.setPointerCapture(pointer);
            }
            catch { }
        }
        handle(e);
        e.preventDefault();
    });
    stage.addEventListener('pointerup', e => {
        if (!ready || !activities.canPet || e.target.closest('button,#care'))
            return;
        if (e.pointerType === 'mouse') {
            if (!keyboard && pointer === null)
                handle(e);
        }
        else if (e.pointerId === pointer)
            end();
    });
    for (const t of ['pointercancel', 'lostpointercapture'])
        stage.addEventListener(t, e => {
            if (e.pointerId === pointer || (!keyboard && e.pointerType === 'mouse' && pointer === null))
                end();
        });
    stage.addEventListener('pointerleave', e => {
        if (!keyboard && pointer === null && e.pointerType !== 'touch')
            end();
    });
    const petKeys = new Map([['enter', 'back'], [' ', 'back'], ['t', 'tail'], ['h', 'head'], ['r', 'rump']]);
    stage.addEventListener('keydown', e => {
        const action = petKeys.get(e.key.toLowerCase());
        if (!ready || !activities.canPet || e.target !== stage || !action || e.ctrlKey || e.metaKey || e.altKey)
            return;
        e.preventDefault();
        if (e.repeat || keyboard || pointer !== null)
            return;
        if (down)
            end();
        lastPointer = null;
        keyboard = action;
        down = true;
        keyTime = 0;
        force = null;
        passedTip = false;
        if (keyboard === 'tail') {
            keyTailStart = cat.tail.point(.185);
            route(keyTailStart);
        }
        else {
            setOver(true);
            area = keyboard === 'head' ? 'head' : 'back';
            operator = keyboard === 'head' ? { u: .13, v: .49 } : { u: keyboard === 'rump' ? .67 : .30, v: .55 };
            track(operator);
        }
    });
    stage.addEventListener('keyup', e => {
        if (!keyboard || keyboard !== petKeys.get(e.key.toLowerCase()))
            return;
        end();
        e.preventDefault();
    });
    stage.addEventListener('blur', () => { if (keyboard)
        end(); });
    window.addEventListener('blur', () => end());
    document.addEventListener('visibilitychange', () => { if (document.hidden) {
        end();
        last = 0;
        purr.update(0, true);
    } });
    function move(dt) {
        age += dt;
        if (edgePointer && !edgeMoved && over && (mode === 'stroke')) {
            const contact = reachBody(edgePointer, true);
            if (contact) {
                target = contact;
                area = contact.zone;
                if (!contact.snapped)
                    edgePointer = null;
            }
            else {
                edgePointer = null;
                setOver(false);
                withdraw();
            }
        }
        edgeMoved = false;
        if (keyboard) {
            keyTime += dt;
            if (keyboard === 'tail') {
                const f = smooth(clamp(keyTime / 2.55)), root = cat.tail.root, length = cat.tail.length + .034;
                const tipU = root.x + length * .923, tipV = (root.y + length * .385) / (935 / 1517);
                route({ u: keyTailStart.u + (tipU - keyTailStart.u) * f, v: keyTailStart.v + (tipV - keyTailStart.v) * f });
                if (keyTime >= 2.68)
                    end();
            }
            else if (keyboard === 'head')
                target = { u: .18 - .05 * Math.cos(keyTime * 3.4), v: .49 + .064 * Math.sin(keyTime * 3.4) };
            else if (keyboard === 'rump')
                target = { u: .67 + .022 * Math.sin(keyTime * 4), v: .50 + .05 * Math.cos(keyTime * 4) };
            else
                target = { u: .30 + .36 * (.5 - .5 * Math.cos(keyTime * 1.7)), v: .55 + .046 * Math.sin(keyTime * 1.7) };
            if (keyboard && mode === 'stroke' && over)
                activities.stroke(area, area === 'tail' ? operator : target);
        }
        if (cat.tail.slipped()) {
            passedTip = true;
            cat.tail.release();
            setOver(false);
            pad = { ...cat.tail.releasePoint };
            target = { ...pad };
            mode = 'tail-open';
            age = 0;
        }
        const constrained = cat.tail.stroke ? cat.tail.gripPoint() : null;
        const inputPoint = constrained ?? (keyboard ? target : operator);
        let desired = 0, height = 0;
        if (mode === 'rest') {
            desired = heldPressure;
        }
        else if (mode === 'stroke') {
            pad = constrained ?? { ...target };
            desired = force === null ? heldPressure : .86 + .13 * force;
        }
        else if (mode === 'tail-open') {
            height = .46;
            if (age > .155)
                withdraw();
        }
        else if (mode === 'withdraw') {
            const t = clamp(age / (reducedMotion() ? .18 : .34)), f = smooth(t);
            pad.u = origin.u + .026 * f;
            pad.v = origin.v + (retreat - origin.v) * f;
            height = startHeight + (1 - startHeight) * f;
            if (t === 1)
                mode = 'away';
        }
        else
            height = 1;
        pressure = follow(pressure, desired, dt, desired > pressure ? .037 : .060);
        altitude = follow(altitude, height, dt, height > altitude ? .076 : .055);
        const tracking = mode === 'stroke';
        const moving = tracking && previousInput && inputPoint;
        const dx = moving ? clamp((inputPoint.u - previousInput.u) / dt, -1.5, 1.5) : 0;
        const dy = moving ? clamp((inputPoint.v - previousInput.v) / dt, -1.6, 1.6) : 0;
        previousInput = tracking ? inputPoint : null;
        vx = follow(vx, dx, dt, .057);
        vy = follow(vy, dy, dt, .057);
        const pull = Math.tanh(8.3 * (vx * .63 + vy * .616 * .86));
        tuck = follow(tuck, mode === 'stroke' ? pull : 0, dt, .089);
    }
    function poseHands(dt) {
        const tail = cat.tail, held = !!tail.stroke;
        let grip = null;
        if (held || handChange.held || handChange.move) {
            const t = tail.gripPoint();
            grip = tailHand;
            grip.configure(view, t, view.x + t.u * view.w, view.y + t.v * view.h, tail.amount, pressure, tail.slide, dt);
        }
        return handChange.place(hand, grip, held, dt, view);
    }
    function tailContact(t, load) {
        return { u: t.ru, v: t.rv, zone: 'tail', pressure: load * .74, dx: vx, dy: vy,
            axisX: t.tx, axisY: t.ty, length: .029, width: t.radius * .76, pads: [] };
    }
    function paint(dt) {
        const { width: w, height: h, dpr } = view;
        view.reduced = reducedMotion();
        const rest = mode === 'rest', visible = mode !== 'away', touching = rest || mode === 'stroke';
        const x = view.x + view.w * pad.u, y = view.y + view.h * pad.v;
        const edgeYaw = .45 * smooth(clamp((x / w - .75) / .19));
        const motionX = Math.tanh(4.6 * vx), motionY = Math.tanh(3.9 * vy);
        const tail = cat.tail;
        const onBody = touching && area !== 'tail' && !tail.stroke;
        const pose = { x, y, pad, coat: onBody ? cat : null, dt, pressure, load: cat.state.load, lift: cat.state.lift, depth: onBody ? cat.tip.depth : 0, altitude, rest, tuck,
            angle: edgeYaw + .17 * motionX - .058 * motionY, motionX, motionY };
        let input = null, blend = 0;
        if (visible) {
            hand.configure(view, pose);
            if (tail.stroke) {
                input = tailContact(tail.point(tail.at), pressure);
            }
            else {
                let pads = null;
                if (onBody) {
                    pads = hand.contacts();
                    if (view.upperNeckExtra) {
                        const drop = cat.upperPadDrop(view, pad, pads);
                        if (drop > 0) {
                            hand.py += drop;
                            for (const finger of pads)
                                finger.y += drop;
                        }
                    }
                }
                const opening = handChange.held || !!handChange.move;
                blend = poseHands(dt);
                if (pads)
                    input = cat.contact(view, opening ? hand.contacts() : pads, pressure * (1 - altitude), vx, vy, pad.u);
                if (!input && onBody && opening && returningToBody && tail.releasePoint) {
                    const q = tailHand.q;
                    tailHand.point(tailHand.layout.cx, tailHand.layout.cy, q);
                    const tuft = tail.closest((q[0] - view.x) / view.w, (q[1] - view.y) / view.h);
                    const support = 1 - smooth(clamp((tuft.distance - tuft.feltRadius) * view.w / (.035 * view.handWidth)));
                    if (support > 0)
                        input = tailContact(tuft, pressure * support);
                }
            }
        }
        else if (handChange.view)
            handChange.reset();
        // The resting hand applies pressure too. Only deliberate contact triggers a response.
        const stroking = mode === 'stroke' && over && onBody && input && input.zone !== 'tail';
        const catView = activities.companion.catView, action = activities.companion.action;
        cat.motion.update(dt, {
            ...action, petting: action.petting && !tail.stroke,
            u: stroking ? pad.u : null, v: pad.v, forward: vx,
            tailSpace: (catView.width - catView.x) / catView.w,
            busyTail: !!tail.stroke || !!tail.releaseAngles || cat.tailMoving(0),
            reduced: view.reduced, sleeping: cat.sleeping
        });
        cat.toyPoint = activities.companion.positionToy(cat.motion);
        cat.draw(catView, input, dt, cat.motion.paws.hug ? hand.palmPoint(view) : null);
        activities.companion.positionProps(cat);
        if (visible && tail.stroke)
            blend = poseHands(dt);
        if (tail.amount < .002 && !tail.stroke) {
            tailAnchor = false;
            returningToBody = false;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.drawImage(room, view.roomX, view.roomY, view.roomW, view.roomH);
        const tree = Math.min(w * .21, h * .34);
        ctx.drawImage(tower, w - tree - Math.max(42, w * .065), h * .006, tree, tree);
        const sw = shadow.width, sh = shadow.height;
        shadowCtx.clearRect(0, 0, sw, sh);
        shadowCtx.filter = 'blur(' + Math.max(.8, view.w * .00135) + 'px)';
        shadowCtx.drawImage(layer, 0, 0, sw, sh);
        shadowCtx.filter = 'none';
        shadowCtx.globalCompositeOperation = 'source-in';
        shadowCtx.fillStyle = '#382316';
        shadowCtx.fillRect(0, 0, sw, sh);
        shadowCtx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = .29;
        ctx.drawImage(shadow, view.w * .0018, view.h * .007, w, h);
        ctx.globalAlpha = 1;
        ctx.drawImage(layer, 0, 0, w, h);
        if (visible) {
            const drawGrip = context => {
                posedHand.draw(context, view, g => tailHand.drawSkin(g), 0);
            };
            if (blend > 0 && blend < 1) {
                if (blendLayer.width !== scene.width || blendLayer.height !== scene.height) {
                    blendLayer.width = scene.width;
                    blendLayer.height = scene.height;
                }
                blendCtx.setTransform(1, 0, 0, 1, 0, 0);
                blendCtx.drawImage(scene, 0, 0);
                blendCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
                drawGrip(blendCtx);
            }
            if (blend < 1) {
                if (hand.transition || hand.sleeveDrop > 1)
                    posedHand.draw(ctx, view, g => hand.drawSkin(g), altitude);
                else
                    hand.draw(ctx);
            }
            if (blend === 1)
                drawGrip(ctx);
            else if (blend > 0) {
                ctx.save();
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.globalAlpha = blend;
                ctx.drawImage(blendLayer, 0, 0);
                ctx.restore();
            }
        }
        if (cat.motion.paws.hug) cat.drawPawTip(ctx);
        activities.companion.draw(ctx, cat);
        if (moonlit)
            drawMoonlight(ctx, view);
        purr.update(input?.pressure ?? 0, false, cat.sleeping, cat.state.breath, cat.motion.paws.purr);
    }
    function frame(ms) {
        requestAnimationFrame(frame);
        if (!ready || !view || document.hidden) {
            last = 0;
            return;
        }
        const elapsed = ms - last;
        activities.tick();
        if (last && elapsed < 32 && (mode === 'rest' || mode === 'away') && !cat.tailMoving(elapsed / 1000))
            return;
        const dt = last ? clamp(elapsed / 1000, .001, .075) : 1 / 60;
        view.reduced = reducedMotion();
        activities.companion.tick(dt, cat, mode === 'stroke' && over);
        last = ms;
        move(dt);
        paint(dt);
    }
    soundButton.onclick = async () => {
        if (soundButton.disabled)
            return;
        soundButton.disabled = true;
        try {
            const on = await purr.toggle();
            soundButton.setAttribute('aria-pressed', String(on));
            soundButton.querySelector('use').setAttribute('href', on ? '#volume' : '#mute');
        }
        catch {
            notice.textContent = '声音未能播放。';
        }
        finally {
            soundButton.disabled = false;
        }
    };
    async function toggleFull() {
        if (viewer.classList.contains('wide'))
            viewer.classList.remove('wide');
        else if (document.fullscreenElement)
            await document.exitFullscreen();
        else
            try {
                await viewer.requestFullscreen();
            }
            catch {
                viewer.classList.add('wide');
            }
        syncFull();
    }
    function syncFull() {
        expand.setAttribute('aria-pressed', String(!!document.fullscreenElement || viewer.classList.contains('wide')));
        layout();
    }
    expand.onclick = toggleFull;
    document.addEventListener('fullscreenchange', syncFull);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && viewer.classList.contains('wide')) {
            viewer.classList.remove('wide');
            syncFull();
        }
    });
    init();
    requestAnimationFrame(frame);
})();
