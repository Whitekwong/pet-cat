const test = require('node:test');
const assert = require('node:assert/strict');
const { Petting, Hunt, readProgress } = require('../play.js');

test('resting, re-entering and jumping across the cat do not earn hearts', () => {
    const game = new Petting();
    for (let i = 0; i < 100; i++)
        assert.equal(game.stroke('back', .45, .5), 0);
    game.release();
    assert.equal(game.stroke('back', .7, .5), 0);
    assert.equal(game.stroke('back', .3, .5), 0);
    assert.equal(game.progress, 0);
    let hearts = 0;
    for (let i = 0; i < 10; i++)
        hearts += game.stroke('back', .3 + i * .07, .5);
    assert.equal(hearts, 1);
});

test('wishes count only the requested zone and outward tail movement', () => {
    const game = new Petting(true);
    const pet = (zone, start, step, count) => {
        let hearts = 0;
        for (let i = 0; i < count; i++)
            hearts += game.stroke(zone, start + step * i, .5);
        return hearts;
    };
    assert.equal(pet('back', .3, .05, 8), 0);
    assert.equal(pet('head', .1, .05, 4), 1);
    assert.equal(pet('back', .3, .05, 8), 1);
    assert.equal(pet('tail', .97, -.04, 4), 0);
    assert.equal(pet('tail', .85, .04, 4), 4);
    assert.equal(game.step, 0);
    assert.notEqual(game.goal, 'tail');
});

test('timed hunt ignores double hits, resets streaks and ends at 20 seconds', () => {
    const game = new Hunt();
    assert.equal(game.hit(game.lane), 1);
    assert.equal(game.hit(game.lane), 0);
    game.tick(300);
    assert.equal(game.hit((game.lane + 1) % 3), 0);
    assert.equal(game.combo, 0);
    for (let i = 0; i < 5; i++) {
        game.tick(300);
        assert.ok(game.hit(game.lane) > 0);
    }
    assert.equal(game.combo, 5);
    assert.equal(game.score, 10);
    game.tick(2000);
    assert.equal(game.combo, 0);
    game.tick(16200);
    assert.equal(game.left, 0);
    assert.equal(game.hit(game.lane), 0);
});

test('a missed firefly breaks the combo and the next one changes lanes', () => {
    const game = new Hunt();
    game.hit(game.lane);
    game.tick(240);
    const previous = game.lane;
    game.tick(game.life);
    assert.notEqual(game.lane, previous);
    assert.equal(game.combo, 0);
    assert.equal(game.score, 1);
});

test('save data cannot select an unknown or locked coat', () => {
    const defaults = { hearts: 0, best: 0, coat: 0 };
    assert.deepEqual(readProgress('bad json'), defaults);
    assert.deepEqual(readProgress('{"hearts":-2,"best":"4","coat":3}'), defaults);
    assert.equal(readProgress('{"hearts":5,"coat":1}').coat, 1);
    assert.equal(readProgress('{"hearts":500,"coat":50}').coat, 0);
});
