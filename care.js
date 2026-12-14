"use strict";

const CatCare = (() => {
    const menu = [
        { name: '小鱼干', fill: 25, icon: 'fish' },
        { name: '鸡腿', fill: 35, icon: 'chicken' },
        { name: '鲜虾', fill: 20, icon: 'shrimp' }
    ];
    const traits = [
        { name: '黏人', detail: '随心摸时，每攒 3 颗心多送 1 颗', cost: 14, recovery: 4 },
        { name: '活泼', detail: '玩逗猫棒更耐久，追羽毛更积极', cost: 9, recovery: 4 },
        { name: '贪睡', detail: '更快入睡，睡觉时精力恢复得更快', cost: 14, recovery: 7 }
    ];
    const bounded = (n, fallback) => Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : fallback;

    class Companion {
        constructor(raw) {
            let saved;
            try { saved = JSON.parse(raw); } catch { }
            this.trait = Number.isInteger(saved?.trait) && traits[saved.trait] ? saved.trait : 0;
            this.food = bounded(saved?.food, 45);
            this.energy = bounded(saved?.energy, 80);
            this.sleeping = saved?.sleeping === true;
            this.idle = 0;
            this.pets = 0;
        }
        save() {
            const { trait, food, energy, sleeping } = this;
            return { trait, food, energy, sleeping };
        }
        get profile() { return traits[this.trait]; }
        get full() { return Math.round(this.food) >= 95; }
        get tired() { return this.energy < this.profile.cost; }
        interact() { this.idle = 0; }
        wake() {
            this.sleeping = false;
            this.interact();
        }
        pet() {
            this.interact();
            return this.trait === 0 && ++this.pets % 3 === 0 ? 1 : 0;
        }
        feed(index) {
            if (this.sleeping || this.full || !menu[index]) return 0;
            this.interact();
            this.food = Math.min(100, this.food + menu[index].fill);
            if (this.full) this.food = 100;
            return index === this.trait ? 2 : 1;
        }
        pounce() {
            if (this.sleeping || this.tired || this.food < 5) return 0;
            this.interact();
            this.energy -= this.profile.cost;
            this.food -= 5;
            return 1;
        }
        advance(seconds, allowNap = true) {
            if (this.sleeping) {
                this.energy = Math.min(100, this.energy + seconds * this.profile.recovery);
                return;
            }
            this.idle = allowNap ? this.idle + seconds : 0;
            const delay = this.tired || this.full ? 10 : this.trait === 2 ? 30 : 75;
            if (this.idle >= delay) this.sleeping = true;
            this.food = Math.max(0, this.food - seconds / 6);
        }
    }

    // A catch needs an approach from outside the ring. Use a wider exit radius
    // so that jitter near the boundary cannot produce repeated catches.
    class Lure {
        armed = false;
        approach(distanceInRadii) {
            if (distanceInRadii > 1.65) this.armed = true;
            if (!this.armed || distanceInRadii > 1) return false;
            this.armed = false;
            return true;
        }
    }
    return { menu, traits, Companion, Lure };
})();
if (typeof module !== 'undefined') module.exports = CatCare;
