"use strict";

const CatPlay = (() => {
    const coats = [
        { name: '橘子', cost: 0 },
        { name: '银灰', cost: 5 },
        { name: '奶茶', cost: 15 },
        { name: '芝麻', cost: 30 }
    ];
    function readProgress(raw) {
        let data;
        try { data = JSON.parse(raw); } catch { }
        const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
        const hearts = count(data?.hearts), best = count(data?.best), coat = count(data?.coat);
        return { hearts, best, coat: coats[coat]?.cost <= hearts ? coat : 0 };
    }

    const distance = { head: .14, back: .32, tail: .08 };
    class Petting {
        constructor(wishes = false) {
            this.order = wishes ? ['head', 'back', 'tail'] : [];
            this.step = 0;
            this.progress = 0;
        }
        get goal() { return this.order[this.step]; }
        release() { this.previous = null; }
        stroke(zone, u, v) {
            const prev = this.previous;
            this.previous = { zone, u, v };
            if (!prev || prev.zone !== zone || (this.goal && zone !== this.goal))
                return 0;
            // Measure in cat widths, independent of frame rate and display size.
            const travel = Math.hypot(u - prev.u, (v - prev.v) * 935 / 1517);
            if (travel > .25) return 0;
            const amount = this.goal === 'tail' ? Math.max(0, u - prev.u) : travel;
            this.progress += amount / (distance[this.goal] ?? .55);
            if (this.progress < 1) return 0;
            if (!this.goal) {
                this.progress -= 1;
                return 1;
            }
            this.progress = 0;
            if (++this.step < this.order.length) return 1;
            // Start the next set on a different spot.
            this.step = 0;
            const [a, b, c] = this.order;
            this.order = Math.random() < .5 ? [b, c, a] : [a, c, b];
            return 4;
        }
    }

    class Hunt {
        left = 20000;
        score = 0;
        combo = 0;
        lane = -1;
        serial = 0;
        constructor() { this.spawn(); }
        spawn() {
            this.serial++;
            this.lane = this.lane < 0 ? Math.floor(Math.random() * 3)
                : (this.lane + 1 + Math.floor(Math.random() * 2)) % 3;
            this.pink = this.serial % 4 === 0;
            this.x = (this.lane + .34 + Math.random() * .32) / 3;
            this.y = .33 + Math.random() * .48;
            this.life = 950 + this.left * .04;
            this.cooldown = 0;
        }
        tick(ms) {
            this.left = Math.max(0, this.left - ms);
            if (!this.left) return;
            if (this.cooldown > 0) {
                this.cooldown -= ms;
                if (this.cooldown > 0) return;
                ms = -this.cooldown;
                this.spawn();
            }
            this.life -= ms;
            if (this.life <= 0) {
                this.combo = 0;
                this.spawn();
            }
        }
        hit(lane) {
            if (!this.left || this.cooldown > 0) return 0;
            this.cooldown = 240;
            if (lane !== this.lane) {
                this.combo = 0;
                return 0;
            }
            this.combo++;
            const points = (this.pink ? 3 : 1) + (this.combo % 5 === 0 ? 2 : 0);
            this.score += points;
            return points;
        }
    }
    return { coats, readProgress, Petting, Hunt };
})();

if (typeof module !== 'undefined') module.exports = CatPlay;
