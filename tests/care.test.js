const test = require('node:test');
const assert = require('node:assert/strict');
const { Companion, Lure } = require('../care.js');

test('care data is bounded and accepts missing or damaged saves', () => {
    const cat = new Companion('broken');
    assert.equal(cat.trait, 0);
    assert.equal(cat.food, 45);
    const saved = new Companion('{"food":120,"energy":-1,"trait":99}');
    assert.equal(saved.food, 100);
    assert.equal(saved.energy, 0);
    assert.equal(saved.trait, 0);
    assert.deepEqual(new Companion(JSON.stringify(cat.save())).save(), cat.save());
});

test('favorite meals grant bonus hearts, full and sleeping cats refuse food', () => {
    const cat = new Companion();
    assert.equal(cat.feed(0), 2);
    assert.equal(cat.feed(1), 1);
    assert.equal(cat.feed(2), 0);
    cat.sleeping = true;
    cat.food = 40;
    assert.equal(cat.feed(0), 0);
    assert.equal(cat.food, 40);
});

test('traits affect treats, play cost and rest', () => {
    const cats = [0, 1, 2].map(trait => new Companion(JSON.stringify({trait})));
    for (const [i, cat] of cats.entries()) {
        assert.equal(cat.feed(i), 2);
        assert.equal(cat.pounce(), 1);
    }
    assert.ok(cats[1].energy > cats[0].energy);
    for (const cat of cats) {
        cat.energy = 0;
        assert.equal(cat.pounce(), 0);
        cat.sleeping = true;
        cat.advance(5);
    }
    assert.ok(cats[2].energy > cats[0].energy);
    assert.equal(cats[2].pounce(), 0);
});

test('automatic naps require idle time and restore energy without exceeding 100', () => {
    const cat = new Companion();
    cat.energy = 5;
    cat.advance(5);
    cat.interact();
    cat.advance(5);
    assert.equal(cat.sleeping, false);
    cat.advance(10);
    assert.equal(cat.sleeping, true);
    cat.advance(60);
    assert.equal(cat.energy, 100);
    assert.equal(cat.sleeping, false);
    cat.advance(90, false);
    assert.equal(cat.sleeping, false);
});

test('wand cannot farm rewards by parking on the cat or jittering on the edge', () => {
    const lure = new Lure();
    assert.equal(lure.approach(0), false);
    assert.equal(lure.approach(2), false);
    assert.equal(lure.approach(.8), true);
    assert.equal(lure.approach(.1), false);
    assert.equal(lure.approach(1.1), false);
    assert.equal(lure.approach(.9), false);
    lure.approach(2);
    assert.equal(lure.approach(.7), true);
});

test('an affectionate cat grants a petting bonus and stays awake when full and rested', () => {
    const cat = new Companion();
    assert.deepEqual([cat.pet(), cat.pet(), cat.pet(), cat.pet()], [0, 0, 1, 0]);
    cat.feed(0);
    cat.advance(2, false);
    cat.feed(0);
    assert.equal(cat.full, true);
    for (let i = 0; i < 120; i++) {
        cat.advance(1);
        assert.equal(cat.sleeping, false);
    }
    cat.food = 3;
    assert.equal(cat.pounce(), 0);
});

test('nap timing depends on energy and trait, interaction postpones it', () => {
    const cats = [0, 1, 2].map(trait => new Companion(JSON.stringify({ trait, energy: 40 })));
    for (const cat of cats) {
        cat.advance(18);
        cat.interact();
        cat.advance(12);
        assert.equal(cat.sleeping, false);
        cat.advance(14);
    }
    assert.deepEqual(cats.map(c => c.sleeping), [false, false, true]);
    cats[0].advance(12);
    cats[1].advance(12);
    assert.equal(cats[0].sleeping, true);
    assert.equal(cats[1].sleeping, false);
});

test('automatic naps resume and end, manual sleep and old saves wait for the player', () => {
    const cat = new Companion('{"energy":3}');
    cat.advance(11);
    const nap = new Companion(JSON.stringify(cat.save()));
    assert.ok(nap.sleeping && nap.autoNap);
    nap.advance(30);
    assert.ok(!nap.sleeping && !nap.autoNap);
    nap.sleep();
    for (const raw of [JSON.stringify(nap.save()), '{"sleeping":true,"energy":90}']) {
        const manual = new Companion(raw);
        manual.advance(40);
        assert.ok(manual.sleeping && !manual.autoNap);
        manual.wake();
        assert.equal(manual.sleeping, false);
    }
});

test('idle activities rotate, can be interrupted and never restart during sleep', () => {
    const cat = new Companion();
    const seen = new Set();
    for (let i = 0; i < 50; i++) {
        cat.advance(1);
        if (cat.activity) seen.add(cat.activity);
    }
    assert.deepEqual(seen, new Set(['look', 'groom', 'stretch']));
    cat.groom();
    assert.equal(cat.activity, 'groom');
    cat.interact();
    assert.equal(cat.activity, null);
    cat.sleep();
    cat.advance(15);
    assert.equal(cat.activity, null);
});

test('catnip has individual reactions and a cooldown that survives interruptions', () => {
    for (const [trait, expected] of ['rub', 'bat', 'sniff'].entries()) {
        const cat = new Companion(JSON.stringify({trait}));
        assert.equal(cat.catnip(), expected);
        cat.advance(.6);
        assert.equal(cat.catnip(), null);
        assert.equal(cat.activity, expected);
        cat.interact();
        assert.equal(cat.activity, null);
        assert.equal(cat.catnip(), null);
        cat.advance(15);
        assert.equal(cat.catnip(), expected);
        cat.sleep();
        cat.advance(20);
        assert.equal(cat.catnip(), null);
    }
});
