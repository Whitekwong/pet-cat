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
    cat.wake();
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

test('an affectionate cat grants a petting bonus and a full cat naps after a meal', () => {
    const cat = new Companion();
    assert.deepEqual([cat.pet(), cat.pet(), cat.pet(), cat.pet()], [0, 0, 1, 0]);
    cat.feed(0);
    cat.advance(2, false);
    cat.feed(0);
    assert.equal(cat.full, true);
    for (let i = 0; i < 10; i++) cat.advance(1);
    assert.equal(cat.sleeping, true);
    assert.equal(new Companion(JSON.stringify(cat.save())).sleeping, true);
    cat.wake();
    cat.food = 3;
    assert.equal(cat.pounce(), 0);
});
