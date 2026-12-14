"use strict";

const CatActions = (() => {
    const clamp = x => Math.max(0, Math.min(1, x));
    const smooth = x => { const t = clamp(x); return t * t * (3 - 2 * t); };
    const follow = (x, target, dt, tau) => x + (target - x) * -Math.expm1(-dt / tau);
    const pi = Math.PI;

    // The feather enters the ring only once per approach. Commit the cost and
    // reward on takeoff, so a tool switch during anticipation can cancel both.
    class Pounce {
        constructor() { this.cancel(); }
        cancel() {
            this.active = false;
            this.elapsed = this.windup = this.launch = 0;
        }
        start(trait) {
            if (this.active) return false;
            this.duration = [.58, .49, .66][trait];
            this.active = true;
            return true;
        }
        get pinned() {
            return this.active && this.elapsed >= this.duration && this.elapsed < this.duration + .54;
        }
        advance(dt, escaped = false) {
            if (!this.active) return false;
            const wasPreparing = this.elapsed < this.duration;
            if (wasPreparing && escaped) {
                this.cancel();
                return false;
            }
            this.elapsed += dt;
            const flight = this.elapsed - this.duration;
            if (flight < 0) {
                this.windup = this.elapsed / this.duration;
                return false;
            }
            this.windup = 0;
            // Push off, pin the feather, then pull the forelegs back under the chest.
            this.launch = smooth(flight / .18) * (1 - smooth((flight - .54) / .48));
            if (flight >= 1.02) this.cancel();
            return wasPreparing;
        }
    }

    class CatMotion {
        constructor(random = Math.random) {
            this.random = random;
            this.tailWait = 2 + random() * 2;
            this.tailAge = this.time = this.contact = this.rough = this.pace = 0;
            this.nuzzle = this.cheek = this.arch = this.lift = this.fold = 0;
            this.wiggle = this.crouch = this.attention = this.tailDrive = 0;
            this.turn = this.launch = this.trackBack = 0;
            this.side = -1;
        }
        update(dt, { u, v = .49, forward = 0, trait = 0, busyTail = false,
            sleeping = false, reduced = false, windup = 0, launch = 0, watching = false,
            aimX = -.3, aimY = 0, tailSpace = 1.2 }) {
            this.time += dt;
            const active = !sleeping && !reduced;
            const stroking = active && u != null;
            const head = stroking && u < .282;
            this.contact = head ? this.contact + dt : 0;
            // Integrate unsigned travel before smoothing. Opposite strokes can
            // cancel in the hand's directional velocity, especially at high FPS.
            const travel = stroking && this.prevU != null
                ? Math.hypot(u - this.prevU, (v - this.prevV) * 935 / 1517) : 0;
            this.prevU = stroking ? u : null;
            this.prevV = v;
            const decay = Math.exp(-dt / .15);
            this.pace = stroking ? this.pace * decay + Math.min(.15, travel) * (1 - decay) / dt : 0;
            this.rough = clamp(this.rough + dt * (this.pace > .85 ? 2.4 : -2.6));
            const blend = (value, goal, tau) => reduced ? 0 : follow(value, goal, dt, tau);
            this.fold = blend(this.fold, smooth((this.rough - .22) / .6), .1);
            const rub = this.contact * (trait === 2 ? 2.7 : 3.5);
            const affection = trait === 0 ? 1 : .74;
            const press = smooth((this.contact - .09) / .32) * (1 - this.fold);
            this.nuzzle = blend(this.nuzzle, affection * press * (.58 - .42 * Math.cos(rub)), .09);
            this.cheek = blend(this.cheek, this.nuzzle * (.046 * Math.sin(rub) +
                .027 * Math.tanh((v - .49) * 14)), .095);
            const back = stroking && u >= .282 && u < .63;
            const arch = back ? smooth((forward - .025) / .17) * (1 - this.fold) : 0;
            this.arch = blend(this.arch, arch, arch > this.arch ? .14 : .32);
            const rear = stroking ? smooth((u - .555) / .09) * (1 - this.fold) : 0;
            this.lift = blend(this.lift, rear, rear > this.lift ? .16 : .29);

            // Aim from the neck in square (body width) units. When the toy is
            // behind the ears, keep looking over the same shoulder until it crosses.
            if (Math.abs(aimY) > .042) this.side = Math.sign(aimY);
            const behind = smooth((aimX + .035) / .18);
            const bearing = Math.atan2(aimY + this.side * behind * .12, Math.max(.07, -aimX));
            const tracking = active && watching;
            this.turn = blend(this.turn, tracking ? -.72 * Math.tanh(bearing / .82) : 0,
                windup ? .075 : trait === 1 ? .09 : .13);
            this.trackBack = blend(this.trackBack, tracking ? behind : 0, .14);
            this.launch = active ? launch : 0;
            this.crouch = active ? smooth(windup * 3.5) * (1 - smooth((windup - .88) / .12)) : 0;
            this.wiggle = .061 * Math.sin(windup * pi * 4) * this.crouch;
            this.attention = blend(this.attention, active && watching ? .55 + .45 * this.crouch : 0, .13);
            this.tailDrive = active && !busyTail ? .32 * this.lift + .15 * this.arch +
                .14 * this.nuzzle + .24 * this.fold + .24 * this.crouch + .18 * launch : 0;
            this.suspendTail = !active || busyTail;
            // A resting curl occupies about .99 body widths. Limit only the
            // outward swing near the edge, leaving manual tail control intact.
            this.extension = Math.max(.06, (tailSpace - .99) * 7);
            if (this.suspendTail) {
                this.tailAge = 0;
                this.tailWait = Math.max(this.tailWait, 1);
            } else if (this.tailAge > 0) {
                this.tailAge += dt;
                if (this.tailAge > 2.4) {
                    this.tailAge = 0;
                    this.tailWait = (trait === 1 ? 2 : 4) + 4 * this.random();
                }
            } else if ((this.tailWait -= dt) <= 0) this.tailAge = dt;
        }
        tail(k) {
            if (this.suspendTail) return 0;
            // Delay the tip relative to the base. Never move the attachment itself.
            const s = smooth((k - .02) / .48);
            const t = clamp((this.tailAge - .32 * k) / 2);
            const idle = .49 * Math.sin(2 * pi * t) * Math.sin(pi * t) ** 2;
            const beat = Math.sin(6 * this.time - 3 * k);
            const angle = idle + this.tailDrive * (.78 + .45 * beat) - 2 * this.wiggle;
            return s * (angle > 0 ? this.extension * Math.tanh(angle / this.extension) : angle);
        }
    }
    return { CatMotion, Pounce };
})();
if (typeof module !== 'undefined') module.exports = CatActions;
