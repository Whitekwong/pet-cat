"use strict";

function createActivities(stage, stopPetting, changeCoat, react) {
    const { Petting, Hunt, coats, readProgress } = CatPlay;
    const get = id => document.getElementById(id);
    const wardrobe = get('wardrobe'), closet = get('coats'), wish = get('wish');
    const round = get('round'), bug = get('bug'), board = get('scoreboard');
    const meter = wish.querySelector('i'), modes = document.querySelectorAll('[data-mode]');
    const guide = {
        free: '轻抚到翻肚皮，点绿色小鱼玩猫薄荷<span><kbd>H</kbd> 摸头　<kbd>空格</kbd> 顺背　<kbd>R</kbd> 揉尾根　<kbd>T</kbd> 捋尾巴　<kbd>N</kbd> 小鱼</span>',
        wish: '跟着气泡抚摸，完成一轮多得 3 颗心<span><kbd>H</kbd> 头　<kbd>空格</kbd> 背　<kbd>T</kbd> 尾巴</span>',
        hunt: '点萤火虫，粉色 3 分，5 连中加 2 分<span><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> 对应左、中、右</span>'
    };
    const spots = {
        head: { title: '揉揉头', u: .17 },
        back: { title: '摸摸背', u: .49 },
        tail: { title: '向右捋尾巴', u: .86 }
    };
    const storageKey = 'momo-cat.v1';
    let raw;
    try { raw = localStorage.getItem(storageKey); }
    catch { get('noSave').hidden = false; }
    const progress = readProgress(raw);
    let mode = 'free', pet = new Petting(), hunt = null, lastTick = null, view;
    let toastTimer, previousNight, switching = false;

    function toast(text) {
        clearTimeout(toastTimer);
        get('status').textContent = get('toast').textContent = text;
        get('toast').hidden = false;
        toastTimer = setTimeout(() => get('toast').hidden = true, 2100);
    }
    function reward(x, y, amount, heart) {
        const tag = document.createElement('div');
        tag.className = 'reward';
        if (heart) tag.append(wardrobe.querySelector('svg').cloneNode(true));
        tag.append('+' + amount);
        tag.style.left = Math.min(view.width - 34, Math.max(34, x)) + 'px';
        tag.style.top = Math.max(48, y - 22) + 'px';
        stage.append(tag);
        const lift = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : -46;
        const animation = tag.animate([{ opacity: 1 }, { opacity: 1, offset: .36 },
            { opacity: 0, translate: '0 ' + lift + 'px' }], { duration: 940, easing: 'ease-out' });
        animation.onfinish = () => tag.remove();
    }
    function renderCoats() {
        get('hearts').textContent = progress.hearts;
        wardrobe.querySelector('i').dataset.coat = progress.coat;
        wardrobe.setAttribute('aria-label', progress.hearts + ' 颗爱心，选择毛色，当前为' + coats[progress.coat].name);
        const next = coats.find(c => c.cost > progress.hearts);
        get('unlock').textContent = next ? '再攒 ' + (next.cost - progress.hearts) + ' 颗爱心解锁「' + next.name + '」' : '四种毛色都收集齐啦！';
        for (const [i, button] of Array.from(get('choices').children).entries()) {
            const locked = coats[i].cost > progress.hearts;
            button.disabled = locked || switching;
            button.setAttribute('aria-pressed', i === progress.coat);
            button.querySelector('small').textContent = locked ? '♥ ' + coats[i].cost : i === progress.coat ? '使用中' : '换上';
        }
    }
    function earn(hearts) {
        const old = progress.hearts;
        progress.hearts += hearts;
        try { localStorage.setItem(storageKey, JSON.stringify(progress)); }
        catch { get('noSave').hidden = false; }
        renderCoats();
        const unlocked = coats.find(c => c.cost > old && c.cost <= progress.hearts);
        if (unlocked) toast('解锁「' + unlocked.name + '」毛色，点右上角换上吧');
    }
    function openCloset(show) {
        closet.hidden = !show;
        wardrobe.setAttribute('aria-expanded', show);
        if (show) stopPetting();
    }
    wardrobe.onclick = () => openCloset(closet.hidden);
    document.addEventListener('pointerdown', e => {
        if (!closet.contains(e.target) && !wardrobe.contains(e.target)) openCloset(false);
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !closet.hidden) {
            openCloset(false);
            wardrobe.focus();
        }
    });
    coats.forEach((coat, i) => {
        const button = document.createElement('button');
        button.innerHTML = '<i class="swatch" data-coat="' + i + '"></i>' + coat.name + '<small></small>';
        button.onclick = async () => {
            if (switching || progress.hearts < coat.cost) return;
            openCloset(false);
            if (i === progress.coat) return;
            switching = true;
            renderCoats();
            try {
                await changeCoat(i);
                progress.coat = i;
                earn(0);
            }
            catch { toast('换毛色失败，请再试一次'); }
            finally {
                switching = false;
                renderCoats();
            }
        };
        get('choices').append(button);
    });
    renderCoats();
    const companion = createCompanion(stage, { stopPetting, toast, earn, reward, react, freeGuide: guide.free });

    function positionWish() {
        if (!pet.goal || !view) return;
        const x = view.x + view.w * spots[pet.goal].u;
        const edge = wish.offsetWidth / 2 + 8;
        wish.style.left = Math.max(edge, Math.min(view.width - edge, x)) + 'px';
    }
    function showWish() {
        get('step').textContent = (pet.step + 1) + '/3';
        get('request').textContent = spots[pet.goal].title;
        get('status').textContent = '心愿 ' + (pet.step + 1) + '，' + spots[pet.goal].title;
        positionWish();
    }
    function stroke(zone, point) {
        if (mode === 'hunt' || switching) return;
        if (mode === 'free') companion.interact();
        let hearts = pet.stroke(zone, point.u, point.v);
        if (pet.goal && (zone === pet.goal || hearts))
            meter.style.transform = 'scaleX(' + pet.progress + ')';
        if (!hearts) return;
        if (pet.goal) showWish();
        if (hearts > 1) toast('三个心愿都实现啦！额外 +3 ♥');
        if (mode === 'free') hearts += companion.petBonus();
        earn(hearts);
        reward(view.x + view.w * point.u, view.y + view.h * point.v, hearts, true);
        react(0, true);
    }
    function showRound(title, summary, action) {
        hunt = null;
        react(0, false);
        board.hidden = bug.hidden = true;
        round.hidden = false;
        round.querySelector('h2').textContent = title;
        get('result').textContent = summary;
        get('start').textContent = action;
        get('status').textContent = title + '，' + summary;
    }
    function finishRound() {
        const { score } = hunt;
        const record = score > progress.best;
        const hearts = Math.ceil(score / 4);
        progress.best = Math.max(score, progress.best);
        earn(hearts);
        showRound((record ? '新纪录！' : '时间到！') + score + ' 分',
            '获得 ' + hearts + ' 颗爱心 · 最高 ' + progress.best + ' 分', '再玩一局');
        if (document.activeElement === stage) get('start').focus({ preventScroll: true });
    }
    function renderHunt() {
        const seconds = Math.ceil(hunt.left / 1000);
        if (get('time').textContent !== seconds + ' 秒') get('time').textContent = seconds + ' 秒';
        get('score').textContent = hunt.score + ' 分';
        get('streak').textContent = hunt.combo > 1 ? hunt.combo + ' 连中' : '';
        bug.hidden = hunt.cooldown > 0;
        if (!bug.hidden) {
            bug.style.left = hunt.x * 100 + '%';
            bug.style.top = hunt.y * 100 + '%';
            bug.classList.toggle('pink', hunt.pink);
            bug.querySelector('span').textContent = hunt.lane + 1;
            react(hunt.y - .5, false);
        }
    }
    function tick() {
        if (!hunt || document.hidden) return;
        if (!closet.hidden || !get('settings').hidden) {
            lastTick = null;
            return;
        }
        const now = performance.now(), serial = hunt.serial, seconds = Math.ceil(hunt.left / 1000);
        hunt.tick(lastTick === null ? 0 : now - lastTick);
        lastTick = now;
        if (!hunt.left) finishRound();
        else if (hunt.serial !== serial || seconds !== Math.ceil(hunt.left / 1000)) renderHunt();
    }
    document.addEventListener('visibilitychange', () => { lastTick = null; });
    function catchBug(lane) {
        if (!closet.hidden || !get('settings').hidden) return;
        const serial = hunt?.serial;
        tick();
        if (!hunt || hunt.serial !== serial || hunt.cooldown > 0) return;
        const points = hunt.hit(lane);
        if (points) {
            reward(hunt.x * view.width, hunt.y * view.height, points, false);
            react(hunt.y - .5, true, hunt.combo);
        }
        renderHunt();
    }
    get('start').onclick = () => {
        hunt = new Hunt();
        lastTick = performance.now();
        round.hidden = true;
        board.hidden = false;
        stage.focus({ preventScroll: true });
        renderHunt();
    };
    stage.addEventListener('pointerdown', e => {
        if (!hunt || e.button !== 0 || e.target.closest('button')) return;
        stage.focus({ preventScroll: true });
        const r = bug.getBoundingClientRect();
        const distance = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
        catchBug(distance <= r.width * .62 ? hunt.lane : -1);
        e.preventDefault();
    });
    stage.addEventListener('keydown', e => {
        if (hunt && e.target === stage && !e.repeat && ['1','2','3'].includes(e.key))
            catchBug(Number(e.key) - 1);
    });
    function select(next) {
        if (mode === next) {
            (round.hidden ? stage : get('start')).focus({ preventScroll: true });
            return;
        }
        if (mode === 'free') companion.setActive(false);
        else stopPetting();
        openCloset(false);
        get('toast').hidden = true;
        if (mode === 'hunt') {
            react(0, false);
            if (previousNight !== document.documentElement.classList.contains('night')) get('night').click();
        }
        mode = next;
        for (const button of modes) button.setAttribute('aria-pressed', button.dataset.mode === mode);
        get('guide').innerHTML = guide[mode];
        hunt = null;
        bug.hidden = board.hidden = round.hidden = true;
        wish.hidden = mode !== 'wish';
        pet = new Petting(mode === 'wish');
        stage.setAttribute('aria-label', mode === 'hunt' ? '抓萤火虫' : '抚摸猫咪');
        stage.setAttribute('aria-keyshortcuts', mode === 'hunt' ? '1 2 3' : 'Space Enter H R T');
        if (mode === 'free') companion.setActive(true);
        if (mode === 'hunt') {
            previousNight = document.documentElement.classList.contains('night');
            if (!previousNight) get('night').click();
            showRound('抓萤火虫', '限时 20 秒 · 最高 ' + progress.best + ' 分', '开始挑战');
            get('start').focus({ preventScroll: true });
        } else {
            if (pet.goal) {
                meter.style.transform = 'scaleX(0)';
                showWish();
            }
            stage.focus({ preventScroll: true });
        }
    }
    for (const button of modes) button.onclick = () => select(button.dataset.mode);
    return {
        get coat() { return progress.coat; },
        get canPet() { return (mode === 'wish' || mode === 'free' && companion.canPet) && !switching && closet.hidden; },
        release() { pet.release(); },
        resize(next) { view = next; positionWish(); companion.resize(next); },
        companion, stroke, tick
    };
}
