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
            this.elapsed = this.windup = this.launch = this.miss = 0;
        }
        start(trait) {
            if (this.active) return false;
            this.miss = 0;
            this.duration = [.58, .49, .66][trait];
            this.active = true;
            return true;
        }
        get pinned() {
            return this.active && this.elapsed >= this.duration && this.elapsed < this.duration + .54;
        }
        advance(dt, escaped = false) {
            this.miss = Math.max(0, this.miss - dt / .48);
            if (!this.active) return false;
            const wasPreparing = this.elapsed < this.duration;
            if (wasPreparing && escaped) {
                const tried = this.windup > .18;
                this.cancel();
                if (tried) this.miss = 1;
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

    // Paw coordinates use the left edge and the spine as origins, in body-width units.
    // The only action allowed to score remains Pounce.advance above.
    class Forepaws {
        constructor(random) {
            this.random = random;
            this.gentle = this.knead = this.phase = this.hugTime = this.wakeTime = 0;
            this.tapTime = this.tap = this.launch = this.stretch = this.hug = 0;
        }
        update(dt, { active, sleeping, petting, u, v, rough, trait, watching,
            nearby, aimX, aimY, windup, launch, miss, stretch }) {
            const free = active && petting && !watching;
            const gentle = free && u != null && rough < .22;
            this.gentle = gentle ? this.gentle + dt : 0;
            if (!gentle) this.triedHug = false;
            if (!gentle || trait !== 0 || u > .29 || v > .78 || v < .47) {
                this.hugTime = 0;
            } else if (!this.triedHug && this.gentle > .85 && this.lastV < .57 && v >= .57) {
                this.triedHug = true;
                if (this.random() < .45) this.hugTime = .82;
            }
            this.lastV = v;
            this.hugTime = Math.max(0, this.hugTime - dt);
            this.hug = smooth((.82 - this.hugTime) / .2) * smooth(this.hugTime / .28);

            const kneading = this.gentle > 1.45;
            this.knead = free ? clamp(this.knead + dt * (kneading ? 2.5 : -3.5)) : 0;
            this.phase = this.knead ? this.phase + dt * 2 * pi / (trait === 2 ? 1.48 : 1.18) : 0;
            this.beat = Math.sin(this.phase) * this.knead * (1 - this.hug);
            this.purr = .22 * this.beat;

            if (this.asleep && !sleeping) this.wakeTime = 2.25;
            this.asleep = sleeping;
            this.wakeTime = free && u == null ? Math.max(0, this.wakeTime - dt) : 0;
            const t = stretch == null ? 2.25 - this.wakeTime : 2.25 * stretch;
            this.stretch = smooth(t / .52) * smooth((1.98 - t) / .58);
            this.dip = smooth((t - .36) / .48) * smooth((1.5 - t) / .58);
            this.arch = smooth((t - .94) / .6) * smooth((2.25 - t) / .72);

            this.launch = active && watching ? launch : 0;
            if (!active || !watching || launch) {
                this.tap = this.tapTime = 0;
                return;
            }
            if (miss) {
                // Finish the aborted swipe at the ring, then look up again.
                this.side ??= aimY > 0 ? 1 : -1;
                this.tap = Math.min(this.tap + dt * 8, .86 * smooth(miss / .82));
                this.tapX = -.072;
                this.tapY = 0;
                this.tapTime = 0;
            } else if (windup || nearby) {
                if (!this.tapTime) this.side = aimY > 0 ? 1 : -1;
                if (windup) {
                    // Keep the same paw through anticipation, even mid-swat.
                    this.tapTime = dt;
                    this.tap = Math.max(this.tap - dt * 5, .7 * Math.sin(pi * windup) ** 2);
                } else {
                    const cycle = .72, previous = Math.floor(this.tapTime / cycle);
                    this.tapTime += dt;
                    const phase = this.tapTime % cycle;
                    if (Math.floor(this.tapTime / cycle) !== previous) this.side *= -1;
                    this.tap = smooth(phase / .23) * smooth((.61 - phase) / .28) *
                        (this.tapTime < cycle ? .78 : 1);
                }
                this.tapX = Math.max(-.135, Math.min(.075, aimX + .269));
                this.tapY = Math.max(-.14, Math.min(.14, aimY));
            } else {
                this.tap = Math.max(0, this.tap - dt * 5);
                this.tapTime = 0;
            }
        }
        pose(side, minX = -.16, thickness = 1, palm) {
            let reach, x, y, press = 0, over = 0;
            if (this.launch) {
                reach = smooth(side < 0 ? this.launch : (this.launch - .12) / .88);
                x = -.094 - side * .008;
                y = side * .047;
                over = side > 0 ? smooth((reach - .7) / .3) : 0;
            } else if (this.tap && side === this.side) {
                reach = this.tap;
                x = this.tapX;
                y = this.tapY + side * .024;
                over = smooth((reach - .72) / .28);
            } else {
                const hug = side > 0 ? this.hug : 0;
                reach = Math.max(this.knead, this.stretch, hug);
                press = (.5 * this.knead + .5 * side * this.beat) * (1 - hug);
                x = Math.max(.111, minX + .068) - .076 * press - .114 * this.stretch;
                y = side * (.132 + .028 * press + .025 * (thickness - 1) - .027 * this.stretch);
                if (hug && palm) {
                    x += (palm.x - x) * hug;
                    y += (palm.y - y) * hug;
                    over = smooth(hug);
                }
            }
            if (!reach) return null;
            const arc = Math.sin(reach * pi);
            return {
                x: .236 + (Math.max(minX, x) - .236) * reach,
                y: side * .056 * (1 - reach) + y * reach + side * .082 * arc,
                press, over
            };
        }
    }

    class CatMotion {
        constructor(random = Math.random) {
            this.random = random;
            this.paws = new Forepaws(random);
            this.tailWait = 2 + random() * 2;
            this.tailAge = this.time = this.contact = this.rough = this.pace = 0;
            this.nuzzle = this.cheek = this.arch = this.lift = this.fold = 0;
            this.wiggle = this.crouch = this.attention = this.tailDrive = 0;
            this.turn = this.launch = this.trackBack = 0;
            this.roll = this.belly = this.relaxed = this.restTime = 0;
            this.curl = this.dream = this.toy = this.wash = this.bat = this.lick = 0;
            this.lean = this.twitch = this.wipe = this.chestLick = 0;
            this.side = -1;
        }
        update(dt, { u, v = .49, forward = 0, trait = 0, busyTail = false,
            sleeping = false, reduced = false, windup = 0, launch = 0, watching = false,
            aimX = -.3, aimY = 0, tailSpace = 1.2, petting = true, nearby = false, miss = 0,
            activity = null, progress = 0 }) {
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
            if (!active || stroking || watching) activity = null;
            this.paws.update(dt, { active, sleeping, petting, u, v, rough: this.rough,
                trait, watching, nearby, aimX, aimY, windup, launch, miss,
                stretch: activity === 'stretch' ? progress : null });
            const blend = (value, goal, tau) => reduced ? 0 : follow(value, goal, dt, tau);
            // Hold the last relaxed pose for a little while after the hand leaves.
            this.restTime = stroking ? 0 : this.restTime + dt;
            const relax = active && petting && !watching && !activity && this.rough < .22;
            if (!relax || this.restTime > (this.roll ? 4 : .55)) this.relaxed = 0;
            else if (stroking) this.relaxed = Math.min(8, this.relaxed + dt);
            const settle = (value, target) => reduced ? 0 : Math.max(value - dt * 2.8, target);
            this.roll = settle(this.roll, smooth((this.relaxed - 3.4) / 1.35));
            this.belly = settle(this.belly, smooth((this.relaxed - 6) / 1.65));
            this.curl = reduced ? 0 : clamp(this.curl + dt * (sleeping ? .7 : -2.5));
            this.dream = sleeping ? this.dream + dt : 0;
            this.twitch = this.curl * Math.max(0, Math.sin(this.dream * 1.03 - 2.7)) ** 80;

            const envelope = smooth(progress * 5) * smooth((1 - progress) * 5);
            const toy = activity === 'sniff' || activity === 'rub' || activity === 'bat';
            this.toy = blend(this.toy, toy ? envelope : 0, .065);
            this.bat = activity === 'bat' ? this.toy * Math.sin(4 * pi * progress) ** 4 : 0;
            this.wash = blend(this.wash, activity === 'groom' ? envelope : 0, .085);
            this.lick = this.wash * Math.sin(progress * pi * 7) ** 4;
            this.chestLick = blend(this.chestLick, activity === 'groom'
                ? envelope * (1 - smooth((progress - .24) / .14)) : 0, .085);
            this.wipe = this.wash * smooth((progress - .45) * 8) * Math.sin(progress * pi * 4) ** 2;
            const sniff = activity === 'sniff' ? .012 * Math.sin(progress * pi * 12) : 0;
            this.lean = this.toy * (.044 + sniff) - .026 * this.bat;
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
            const glance = activity === 'look' ? .51 * envelope * Math.sin(progress * pi * 2) : 0;
            const rubToy = activity === 'rub' ? .24 * Math.sin(progress * pi * 5) : 0;
            const idleTurn = glance + this.toy * (.33 + rubToy) - .38 * this.wash;
            this.turn = blend(this.turn, tracking ? -.72 * Math.tanh(bearing / .82) * (1 - miss) : idleTurn,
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
