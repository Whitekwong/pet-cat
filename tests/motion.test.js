const test = require('node:test');
const assert = require('node:assert/strict');
const { CatMotion, Pounce } = require('../motion.js');

const step = (motion, input, seconds = 1, fps = 60) => {
    for (let i = 0; i < Math.round(seconds * fps); i++) motion.update(1 / fps, input);
    return motion;
};

test('gentle stroking rolls onto one side before exposing the belly, then settles', () => {
    for (const fps of [20, 60, 120]) {
        const m = step(new CatMotion(), {u: .45}, 2, fps);
        assert.equal(m.roll, 0);
        step(m, {u: .45}, 3, fps);
        assert.ok(m.roll > .9 && !m.belly);
        step(m, {u: .45}, 3, fps);
        assert.equal(m.belly, 1);
        step(m, {}, 2, fps);
        assert.equal(m.belly, 1);
        step(m, {}, 5, fps);
        assert.equal(m.roll, 0);
    }
});

test('sleep curls and twitches, wake-up and reduced motion clear the pose', () => {
    const m = step(new CatMotion(), {sleeping:true}, 2);
    assert.equal(m.curl, 1);
    let twitch = 0;
    for (let i = 0; i < 600; i++) {
        m.update(1/60, {sleeping:true});
        twitch = Math.max(twitch, m.twitch);
    }
    assert.ok(twitch > .5);
    step(m, {}, .7);
    assert.equal(m.curl, 0);
    assert.ok(m.paws.stretch);
    step(m, {sleeping:true, reduced:true}, 3);
    assert.equal(m.curl, 0);
    assert.equal(m.twitch, 0);
});

test('short finger lifts preserve relaxation but a long pause or a tool change clears it', () => {
    const m = step(new CatMotion(), { u: .4 }, 2);
    step(m, {}, .3);
    step(m, { u: .4 }, 3);
    assert.equal(m.roll, 1);
    step(m, { watching: true }, .5);
    assert.equal(m.roll, 0);
    step(m, { u: .4 }, 2);
    step(m, {}, 1);
    step(m, { u: .4 }, 2);
    assert.equal(m.roll, 0);
});

test('idle and toy gestures yield to contact and reduced motion', () => {
    for (const [activity, field] of [['groom','wash'],['sniff','toy'],['rub','toy'],['bat','bat'],['look','turn']]) {
        const m = new CatMotion();
        let peak = 0;
        for (let i = 0; i < 120; i++) {
            m.update(1/60, {activity,progress:i/120});
            peak = Math.max(peak, Math.abs(m[field]));
        }
        assert.ok(peak > .25, activity);
        step(m, {u:.4,activity,progress:.45}, .8);
        assert.ok(Math.abs(m[field]) < .01);
        step(m, {activity,progress:.4,reduced:true});
        assert.equal(m[field], 0);
    }
});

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

test('gentle petting alternates paw pressure, shoulder weight and purr at different frame rates', () => {
    for (const fps of [20, 60, 120]) {
        const m = new CatMotion();
        step(m, { u: .4 }, .9, fps);
        assert.equal(m.paws.knead, 0);
        let high = 0, low = 0;
        for (let i = 0; i < fps * 3; i++) {
            m.update(1 / fps, { u: .4 + .07 * Math.sin(i * 3 / fps) });
            const p = m.paws;
            if (Math.abs(p.beat) < .9) continue;
            const upper = p.pose(-1), lower = p.pose(1);
            assert.equal(Math.sign(upper.x - lower.x), Math.sign(p.beat));
            assert.equal(Math.sign(lower.press - upper.press), Math.sign(p.beat));
            high = Math.max(high, p.purr);
            low = Math.min(low, p.purr);
        }
        assert.ok(high > .1 && low < -.1);
        step(m, {}, .6, fps);
        assert.equal(m.paws.pose(1), null);
    }
});

test('rough rubbing, changing tools and reduced motion interrupt kneading', () => {
    for (const input of [{ watching: true }, { sleeping: true }, { reduced: true }, { petting: false }]) {
        const m = step(new CatMotion(), { u: .39 }, 3);
        assert.ok(m.paws.knead > .9);
        m.update(.02, input);
        assert.equal(m.paws.knead, 0);
        assert.equal(m.paws.purr, 0);
    }
    const m = new CatMotion();
    for (let i = 0; i < 180; i++) m.update(1/60, { u: .4 + .17 * Math.sin(i / 3) });
    assert.equal(m.paws.knead, 0);
});

test('only an affectionate cat occasionally hugs a retreating hand, never holding the input', () => {
    for (const [trait, roll, hugs] of [[0, .1, true], [0, .95, false], [1, .1, false], [2, .1, false]]) {
        const m = step(new CatMotion(() => roll), { u: .15, v: .48, trait }, 1.5);
        assert.equal(m.paws.hug, 0);
        step(m, { u: .15, v: .61, trait }, .25);
        assert.equal(m.paws.hug > .8, hugs);
        m.update(.01, {});
        assert.equal(m.paws.hug, 0);
    }
});

test('wake-up extends paws, lowers shoulders, arches the back and yields to input', () => {
    const m = step(new CatMotion(), { sleeping: true });
    const p = m.paws;
    step(m, {}, .35);
    assert.ok(p.stretch > .5 && !p.dip && !p.arch);
    step(m, {}, .55);
    assert.ok(p.dip > .9 && !p.arch);
    step(m, {}, .6);
    assert.ok(p.arch > .85 && p.stretch > .5);
    step(m, {}, 1);
    assert.equal(p.pose(-1), null);
    for (const input of [{ u: .5 }, { watching: true }, { petting: false }, { reduced: true }]) {
        step(m, { sleeping: true });
        step(m, {}, .5);
        m.update(.02, input);
        assert.equal(p.stretch, 0);
        assert.equal(p.arch, 0);
    }
});

test('a nearby feather gets a tentative tap then alternating swats, a miss re-aims without a catch', () => {
    const m = new CatMotion(), p = new Pounce(), taps = [];
    const wand = { watching: true, nearby: true, aimX: -.32, aimY: -.09 };
    let previous = 0;
    for (let i = 0; i < 150; i++) {
        m.update(1/60, wand);
        const side = m.paws.pose(-1) ? -1 : m.paws.pose(1) ? 1 : 0;
        if (side && !previous) taps.push(side);
        if (side) assert.equal(m.paws.pose(-side), null);
        previous = side;
    }
    assert.deepEqual(taps.slice(0, 3), [-1, 1, -1]);
    p.start(0);
    p.advance(.38);
    assert.equal(p.advance(.02, true), false);
    assert.ok(p.miss > 0);
    step(m, { ...wand, nearby: false, miss: p.miss }, .12);
    assert.ok(m.paws.pose(-1) || m.paws.pose(1));
    assert.equal(p.advance(1), false);
    assert.equal(p.miss, 0);
    step(m, { watching: true }, .6);
    assert.equal(m.paws.pose(-1), null);
    assert.equal(m.paws.pose(1), null);
});

test('one approach charges once even after alternating taps, with or without motion', () => {
    const { Companion, Lure } = require('../care.js');
    for (const reduced of [false, true]) {
        const cat = new Companion(), lure = new Lure(), p = new Pounce(), m = new CatMotion();
        let hearts = 0;
        function approach(distance, frames) {
            for (let i = 0; i < frames; i++) {
                if (lure.approach(distance) && !p.active) p.start(cat.trait);
                if (p.advance(.05, lure.armed)) hearts += cat.pounce();
                m.update(.05, { watching: true, nearby: distance > 1 && distance < 1.9, reduced,
                    launch: p.launch, windup: p.windup, miss: p.miss });
                if (reduced) {
                    assert.equal(m.paws.pose(-1), null);
                    assert.equal(m.paws.pose(1), null);
                }
            }
        }
        approach(1.8, 42);
        approach(.8, 6);
        approach(2, 12);
        assert.deepEqual([hearts, cat.food, cat.energy], [0, 45, 80]);
        approach(.4, 80);
        assert.deepEqual([hearts, cat.food, cat.energy], [1, 40, 66]);
    }
});
