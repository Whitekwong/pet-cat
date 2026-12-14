const test = require('node:test');
const assert = require('node:assert/strict');
const { CatMotion, Pounce } = require('../motion.js');

const step = (motion, input, seconds = 1, fps = 60) => {
    for (let i = 0; i < Math.round(seconds * fps); i++) motion.update(1 / fps, input);
    return motion;
};

test('head contact starts an affectionate nuzzle and release settles it', () => {
    const head = { u: .17, v: .58 };
    const a = step(new CatMotion(), head, .65);
    const b = step(new CatMotion(), { ...head, trait: 2 }, .65);
    assert.ok(a.nuzzle > .5 && a.nuzzle > b.nuzzle);
    assert.ok(a.cheek > 0);
    step(a, {}, 1.5);
    assert.ok(a.nuzzle < .01 && Math.abs(a.cheek) < .001);
});

test('a forward pass arches the spine, rump contact raises the hips, idle hands do neither', () => {
    const m = step(new CatMotion(), { u: .43, forward: .3 });
    assert.ok(m.arch > .7 && m.lift < .01);
    step(m, { u: .43, forward: -.3 });
    assert.ok(m.arch < .1);
    step(m, { u: .68 });
    assert.ok(m.lift > .9 && m.arch < .01);
    step(m, {}, 1.6);
    assert.ok(m.lift < .01);
});

test('a brief fast pass is tolerated, continued rough contact folds the ears', () => {
    for (const fps of [30, 60, 144]) {
        const m = new CatMotion();
        for (let i = 0; i < fps; i++) {
            const u = .44 + .12 * Math.sin(15 * i / fps);
            m.update(1 / fps, { u });
            if (i / fps < .08) assert.ok(m.fold < .1);
        }
        assert.ok(m.fold > .65);
        step(m, {}, 1.8);
        assert.ok(m.fold < .01);
    }
});

test('idle tail motion yields to gripping, recovery, sleeping and reduced motion', () => {
    const m = new CatMotion(() => .5);
    let peak = 0;
    for (let i = 0; i < 480; i++) {
        m.update(1 / 60, {});
        peak = Math.max(peak, Math.abs(m.tail(.85)));
    }
    assert.ok(peak > .16);
    for (const flag of ['busyTail', 'sleeping', 'reduced']) {
        step(m, { u: .65, [flag]: true });
        assert.equal(m.tail(.85), 0);
    }
    assert.equal(m.lift, 0);
});

test('windup wiggles both ways before one strike across different frame rates', () => {
    for (const fps of [20, 60, 120]) {
        const p = new Pounce(), m = new CatMotion();
        assert.ok(p.start(1));
        assert.equal(p.start(1), false);
        let strikes = 0, left = 0, right = 0, reach = 0;
        for (let i = 0; i < 2 * fps; i++) {
            if (p.advance(1 / fps)) {
                assert.ok(left < -.008 && right > .008);
                strikes++;
            }
            m.update(1 / fps, { windup: p.windup, launch: p.launch });
            left = Math.min(left, m.wiggle);
            right = Math.max(right, m.wiggle);
            reach = Math.max(reach, p.launch);
        }
        assert.equal(strikes, 1);
        assert.ok(reach > .9 && !p.active);
    }
});

test('a large cat keeps its tail root fixed and limits outward swishes', () => {
    const m = new CatMotion(() => .5);
    let peak = 0;
    for (let i = 0; i < 360; i++) {
        m.update(1 / 60, { u: .68, tailSpace: 1.004 });
        assert.equal(Math.abs(m.tail(0)), 0);
        peak = Math.max(peak, m.tail(.7));
    }
    assert.ok(peak > .05 && peak < .1);
});

test('leaving the wand cancels pending strikes, reduced motion suppresses poses', () => {
    const p = new Pounce();
    p.start(2);
    p.advance(.1);
    p.cancel();
    assert.equal(p.advance(1), false);
    const m = step(new CatMotion(), { u: .17 });
    m.update(.02, { reduced: true, windup: .25 });
    assert.equal(m.nuzzle, 0);
    assert.equal(m.wiggle, 0);
});

test('wand tracking rotates the head in both directions and looks back at a toy behind the shoulder', () => {
    const m = new CatMotion();
    step(m, { watching: true, aimX: -.22, aimY: -.18 });
    assert.ok(m.turn > .43 && m.turn < .8);
    step(m, { watching: true, aimX: -.22, aimY: .18 });
    assert.ok(m.turn < -.43);
    step(m, { watching: true, aimX: .32, aimY: 0 });
    assert.ok(Math.abs(m.turn) > .55);
    step(m, { watching: true, aimX: -.25, aimY: 0 });
    assert.ok(Math.abs(m.turn) < .02);
    m.update(.02, { watching: true, aimX: .3, aimY: .3, reduced: true });
    assert.equal(m.turn, 0);
});

test('the lunge holds the toy for a visible beat and retracts exactly once', () => {
    for (const trait of [0, 1, 2]) {
        const p = new Pounce();
        p.start(trait);
        let frames = 0, catches = 0;
        for (let i = 0; i < 150; i++) {
            if (p.advance(1/60)) catches++;
            if (p.launch > .95) frames++;
        }
        assert.ok(frames >= 20);
        assert.equal(catches, 1);
        assert.equal(p.launch, 0);
        assert.equal(p.active, false);
    }
});

test('a fly-by can escape before takeoff but moving the rod after contact cannot double count', () => {
    const p = new Pounce();
    p.start(0);
    p.advance(.17);
    assert.equal(p.pinned, false);
    assert.equal(p.advance(.08, true), false);
    assert.equal(p.active, false);
    p.start(0);
    assert.equal(p.advance(.6), true);
    assert.equal(p.pinned, true);
    assert.equal(p.advance(.2, true), false);
    assert.equal(p.pinned, true);
    p.advance(.4);
    assert.equal(p.pinned, false);
});
