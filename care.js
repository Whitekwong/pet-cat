"use strict";

const CatCare = (() => {
    const menu = [
        { name: '小鱼干', fill: 25, icon: 'fish' },
        { name: '鸡腿', fill: 35, icon: 'chicken' },
        { name: '鲜虾', fill: 20, icon: 'shrimp' }
    ];
    const traits = [
        { name: '黏人', detail: '每攒 3 颗抚摸爱心多送 1 颗，喜欢蹭玩具', cost: 14, recovery: 4, napBelow: 60, delay: 36, toy: 'rub' },
        { name: '活泼', detail: '玩逗猫棒更耐久，喜欢拍玩具', cost: 9, recovery: 4, napBelow: 50, delay: 48, toy: 'bat' },
        { name: '贪睡', detail: '更快入睡，恢复更快，喜欢闻玩具', cost: 14, recovery: 7, napBelow: 70, delay: 24, toy: 'sniff' }
    ];
    const durations = { look: 3.8, stretch: 2.25, groom: 4.8, rub: 3.4, bat: 2.6, sniff: 3 };
    const idleActions = ['look', 'groom', 'stretch'];
    const bounded = (n, fallback) => Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : fallback;

    class Companion {
        constructor(raw) {
            let saved;
            try { saved = JSON.parse(raw); } catch { }
            this.trait = Number.isInteger(saved?.trait) && traits[saved.trait] ? saved.trait : 0;
            this.food = bounded(saved?.food, 45);
            this.energy = bounded(saved?.energy, 80);
            this.sleeping = saved?.sleeping === true;
            // Old saves cannot distinguish a nap from a player's choice to sleep.
            this.autoNap = this.sleeping && saved?.autoNap === true;
            this.idleIndex = this.cooldown = 0;
            this.interact();
            this.pets = 0;
        }
        save() {
            const { trait, food, energy, sleeping, autoNap } = this;
            return { trait, food, energy, sleeping, autoNap };
        }
        get profile() { return traits[this.trait]; }
        get full() { return Math.round(this.food) >= 95; }
        get tired() { return this.energy < this.profile.cost; }
        interact() {
            this.idle = this.elapsed = 0;
            this.activity = null;
            this.nextIdle = 6;
        }
        sleep(automatic = false) {
            this.interact();
            this.sleeping = true;
            this.autoNap = automatic;
        }
        wake() {
            this.sleeping = this.autoNap = false;
            this.interact();
        }
        groom() {
            if (this.sleeping) return;
            this.interact();
            this.activity = 'groom';
        }
        catnip() {
            if (this.sleeping || this.cooldown > 0) return null;
            this.interact();
            this.cooldown = 9;
            this.activity = this.profile.toy;
            return this.activity;
        }
        get progress() { return this.activity ? this.elapsed / durations[this.activity] : 0; }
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
        advance(seconds, allowNap = true, allowIdle = allowNap) {
            this.cooldown = Math.max(0, this.cooldown - seconds);
            if (this.sleeping) {
                this.energy = Math.min(100, this.energy + seconds * this.profile.recovery);
                if (this.autoNap && this.energy >= 100) this.wake();
                return;
            }
            this.idle = allowNap ? this.idle + seconds : 0;
            this.food = Math.max(0, this.food - seconds / 6);
            if (this.energy < this.profile.napBelow && this.idle >= (this.tired ? 10 : this.profile.delay)) {
                this.sleep(true);
                return;
            }
            if (this.activity) {
                this.elapsed += seconds;
                if (this.elapsed >= durations[this.activity]) {
                    this.activity = null;
                    this.nextIdle = this.idle + 7;
                }
            } else if (allowIdle && this.idle >= this.nextIdle) {
                this.activity = idleActions[this.idleIndex++ % idleActions.length];
                this.elapsed = 0;
            }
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
