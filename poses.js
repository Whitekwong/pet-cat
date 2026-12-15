"use strict";

// Additional fur and joints for the underside of the cat. Cache each tufted
// surface once, then move its attachment points with the live coat mesh.
const CatPoses = (() => {
    const cache = new Map();
    const cream = [242, 232, 218], ginger = [168, 120, 77];
    const pi = Math.PI;
    function tuft(color, soft = false) {
        const key = color.join() + soft;
        if (cache.has(key)) return cache.get(key);
        const c = document.createElement('canvas');
        c.width = c.height = 512;
        const g = c.getContext('2d');
        const shade = g.createRadialGradient(212, 172, 15, 256, 256, 251);
        for (const [t, light, alpha] of [[0, 18, 1], [.58, 0, 1], [.87, -19, soft ? .58 : 1], [1, -48, 0]]) {
            const rgb = color.map(v => v + light);
            shade.addColorStop(t, 'rgba(' + rgb.join() + ',' + alpha + ')');
        }
        g.fillStyle = shade;
        g.fillRect(0, 0, 512, 512);
        let seed = 37;
        const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
        g.globalCompositeOperation = 'source-atop';
        for (let i = 0; i < 24000; i++) {
            const x = random() * 512, y = random() * 512, length = 5 + random() * 23;
            const slope = .003 * (x - 256) + .4 * Math.sin(y * .023) + random() * .4 - .2;
            g.strokeStyle = random() > .48 ? '#fffcf513' : '#4d31190d';
            g.lineWidth = .55 + random() * 1.1;
            g.beginPath();
            g.moveTo(x, y);
            g.quadraticCurveTo(x + length * slope, y + length * .6, x + length * slope * .8, y + length);
            g.stroke();
        }
        const softened = document.createElement('canvas');
        softened.width = softened.height = 256;
        const ink = softened.getContext('2d');
        ink.imageSmoothingQuality = 'high';
        ink.drawImage(c, 0, 0, 256, 256);
        cache.set(key, softened);
        return softened;
    }
    function fur(g, img, x, y, rx, ry, angle = 0) {
        g.save();
        g.translate(x, y);
        g.rotate(angle);
        g.drawImage(img, -rx, -ry, 2 * rx, 2 * ry);
        g.restore();
    }
    function oval(g, color, x, y, rx, ry, rotation = 0) {
        g.beginPath();
        g.ellipse(x, y, rx, ry, rotation, 0, 2 * pi);
        g.fillStyle = color;
        g.fill();
    }
    // Draw the tabby cap, cheeks and muzzle as one coat. Comb short hairs
    // across the markings before adding the eyelids, nose and mouth.
    function faceCoat(color) {
        const key = 'face' + color.join();
        if (cache.has(key)) return cache.get(key);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 480;
        const g = canvas.getContext('2d');
        g.setTransform(2, 0, 0, 2, 240, 240);
        const tone = light => 'rgb(' + color.map(c => c + light).join() + ')';
        const cap = g.createRadialGradient(-8, -28, 7, 0, 0, 100);
        cap.addColorStop(0, tone(29));
        cap.addColorStop(.64, tone(6));
        cap.addColorStop(1, tone(-34));
        g.fillStyle = cap;
        g.fill(new Path2D('M0 -84 C60 -84 84 -54 94 -14 Q111 33 70 57 Q28 83 0 82 Q-28 83 -70 57 Q-111 33 -94 -14 C-84 -54 -60 -84 0 -84'));
        g.globalCompositeOperation = 'source-atop';
        const ivory = g.createLinearGradient(0, -15, 0, 83);
        ivory.addColorStop(0, '#e1d3c0');
        ivory.addColorStop(.58, '#f4ece1');
        ivory.addColorStop(1, '#c2ab95');
        g.fillStyle = ivory;
        g.fill(new Path2D('M-102 50 Q-76 39 -53 24 C-32 12 -17 21 -10 -2 Q-6 -18 -1 -22 C7 -19 6 5 20 12 C41 18 49 14 63 28 Q78 37 104 40 L85 91 H-85 Z'));
        for (const sign of [-1, 1]) {
            g.save();
            g.scale(sign, 1);
            g.fillStyle = '#45241352';
            g.fill(new Path2D('M2 -88 Q3 -62 13 -37 Q15 -59 10 -66 Q25 -53 26 -25 Q34 -47 19 -81 Z M35 -80 Q52 -59 41 -36 Q61 -55 51 -78Z M85 -45 Q75 -30 56 -23 Q86 -26 91 -34 Z M101 -3 Q78 12 56 9 Q80 25 102 8 Z M99 22 L74 28 Q88 35 96 30Z'));
            const brow = g.createRadialGradient(38, -8, 2, 38, -8, 30);
            brow.addColorStop(0, '#fff4d692');
            brow.addColorStop(1, '#fff4d600');
            oval(g, brow, 38, -8, 32, 27);
            const socket = g.createRadialGradient(36, 5, 1, 36, 5, 24);
            socket.addColorStop(0, '#35191194');
            socket.addColorStop(1, '#46261800');
            oval(g, socket, 36, 5, 28, 17);
            const cheek = g.createRadialGradient(20, 32, 4, 24, 36, 32);
            cheek.addColorStop(0, '#fffaf0');
            cheek.addColorStop(.72, '#f5ece0');
            cheek.addColorStop(1, '#b29a8326');
            oval(g, cheek, 24, 36, 34, 27);
            g.restore();
        }
        const { data } = g.getImageData(0, 0, 480, 480);
        let seed = 31;
        const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
        g.globalCompositeOperation = 'source-over';
        g.lineWidth = .58;
        g.globalAlpha = .57;
        for (let i = 0; i < 36000; i++) {
            const x = random() * 202 - 101, y = random() * 168 - 85;
            const k = 4 * (Math.floor(240 + x * 2) + 480 * Math.floor(240 + y * 2));
            if (!data[k + 3]) continue;
            const a = Math.atan2(y - 19, x * 1.55) + (random() - .5) * .58;
            const d = 1.5 + random() * 5, l = 44 * (random() - .5);
            g.strokeStyle = 'rgb(' + [data[k] + l, data[k + 1] + l, data[k + 2] + l].join() + ')';
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
            g.stroke();
        }
        g.globalAlpha = 1;
        // Let the chin feather into the white ruff without fading the eyes.
        const edge = g.createRadialGradient(0, -3, 0, 0, -3, 107);
        edge.addColorStop(.62, 'black');
        edge.addColorStop(.84, '#000e');
        edge.addColorStop(1, 'transparent');
        g.globalCompositeOperation = 'destination-in';
        g.save();
        g.scale(1, .88);
        g.fillStyle = edge;
        g.fillRect(-120, -140, 240, 280);
        g.restore();
        g.globalCompositeOperation = 'source-over';
        g.lineCap = 'round';
        for (const sign of [-1, 1]) {
            g.save();
            g.scale(sign, 1);
            g.fillStyle = '#301f1b';
            g.fill(new Path2D('M16 3 Q34 13 60 -6 Q54 -4 55 -7 Q35 7 16 2 Z'));
            g.beginPath();
            g.moveTo(0, 37);
            g.bezierCurveTo(4, 44, 13, 47, 23, 41);
            g.strokeStyle = '#764b3f';
            g.lineWidth = 1.85;
            g.stroke();
            for (let i = 0; i < 4; i++) {
                const y = 27 + i * 5;
                oval(g, '#84523888', 25 + i % 2 * 6, y, 1.35, 1);
                g.beginPath();
                g.moveTo(34 + i % 2 * 4, y);
                g.quadraticCurveTo(83, y - 27 + i * 9, 124 - i * 6, y - 18 + i * 14);
                g.lineWidth = 1.1;
                g.strokeStyle = '#fff9e4c4';
                g.stroke();
            }
            g.restore();
        }
        g.beginPath();
        g.moveTo(0, 28);
        g.lineTo(0, 38);
        g.strokeStyle = '#714333';
        g.lineWidth = 2;
        g.stroke();
        const nose = g.createLinearGradient(0, 18, 0, 32);
        nose.addColorStop(0, '#eba598');
        nose.addColorStop(1, '#9c5148');
        g.fillStyle = nose;
        g.fill(new Path2D('M-13 22 C-16 15 16 15 13 22 Q0 40 -13 22'));
        for (const sign of [-1, 1]) oval(g, '#86403a', sign * 9, 23, 3, 1.55, -.36 * sign);
        cache.set(key, canvas);
        return canvas;
    }
    function face(g, coat, color, head, angle, lick, twitch) {
        g.save();
        g.translate(head.x, head.y);
        g.rotate(angle);
        for (const sign of [-1, 1]) {
            g.save();
            g.scale(sign, 1);
            g.translate(57, -44);
            g.rotate(sign * .14 * twitch);
            g.beginPath();
            g.moveTo(-32, -7);
            g.quadraticCurveTo(-5, -43, 30, -59);
            g.bezierCurveTo(43, -66, 42, -8, 32, 25);
            g.closePath();
            g.clip();
            fur(g, coat, 0, -15, 74, 78);
            const ear = g.createLinearGradient(0, -47, 0, -6);
            ear.addColorStop(0, '#d89b89');
            ear.addColorStop(.6, '#af685b');
            ear.addColorStop(1, '#6b4131');
            g.fillStyle = ear;
            g.fill(new Path2D('M-12 -9 Q4 -31 25 -47 Q31 -51 31 -42 Q33 -19 23 4Z'));
            g.strokeStyle = '#fff4dc5a';
            g.lineWidth = .9;
            for (let i = 0; i < 10; i++) {
                g.beginPath();
                g.moveTo(32 - i * .6, -35 + 3 * i);
                g.quadraticCurveTo(23, -29 + i * 3, 9 + i % 3 * 5, -17 + 1.4 * i);
                g.stroke();
            }
            g.restore();
        }
        g.drawImage(faceCoat(color), -120, -120, 240, 240);
        if (lick > .01) oval(g, '#e98f91', 0, 44 + 11 * lick, 11, 22 * lick);
        g.restore();
    }
    function segment(g, img, a, b, radius) {
        const dx = b.x - a.x, dy = b.y - a.y;
        fur(g, img, (a.x + b.x) / 2, (a.y + b.y) / 2, radius,
            Math.hypot(dx, dy) / 2 + radius * .82, Math.atan2(-dx, dy));
    }
    function leg(g, base, elbow, toe, upper, white, pads, size = 1) {
        segment(g, upper, base, elbow, size * 48);
        segment(g, white, elbow, toe, size * 36);
        g.save();
        g.translate(toe.x, toe.y);
        g.rotate(Math.atan2(toe.x - elbow.x, elbow.y - toe.y));
        g.scale(size, size);
        fur(g, white, 0, 0, 40, 42);
        for (let i = -1.5; i <= 1.5; i++) {
            const x = i * 15, y = -24 + 5 * i * i;
            fur(g, white, x, y, 14, 17, i * .21);
            if (pads) {
                g.save();
                g.globalAlpha *= pads;
                oval(g, '#d89289', x, y, 5.8, 8, i * .18);
                g.restore();
            }
        }
        if (pads) {
            g.globalAlpha *= pads;
            oval(g, '#cb817a', 0, 7, 17, 12);
            oval(g, '#cf857e', 0, 0, 9, 10);
        }
        g.restore();
    }
    function draw(g, view, cat) {
        const m = cat.motion, side = m.roll, belly = m.belly, curl = m.curl;
        const show = Math.max(side, curl, m.wash);
        if (show < .005) return;
        const point = (u, v) => ({
            x: cat.surface.sample(cat.xy, u, v, 0) * 1000,
            y: cat.surface.sample(cat.xy, u, v, 1) * 1000 * view.h / view.w
        });
        const color = coatTints[cat.coat] || ginger;
        const coat = tuft(color), white = tuft(cream);
        const head = point(.17, .49), chest = point(.334, .49), hip = point(.64, .49);
        const center = point(.46, .49), breadth = cat.widthScale(.46);
        g.save();
        g.translate(view.x, view.y);
        g.scale(view.w / 1000, view.w / 1000);
        // Keep the chin aimed toward the chest while the pose fades out.
        const angle = (-.56 * side - .72 * belly - .67 * curl + .25 * m.wash - 1.30 * m.chestLick)
            / (side + curl + m.wash);
        const neck = point(.245, .51);
        g.globalAlpha = show;
        fur(g, tuft(cream, true), neck.x + 12, neck.y + 12, 87, 81, angle);
        if (side) {
            g.globalAlpha = side;
            const flank = 66 * (1 - belly);
            fur(g, tuft(cream, true), center.x, center.y + flank * breadth,
                (76 + 52 * belly) * breadth, 240, -pi / 2);
            for (const sign of [-1, 1]) {
                const shift = flank + sign * (43 + 44 * belly) * breadth;
                leg(g, hip, { x: hip.x + 45, y: hip.y + shift },
                    { x: hip.x - 46 + 18 * sign, y: hip.y + shift * 1.39 },
                    coat, white, belly, 1.13);
                leg(g, chest, { x: chest.x - 48, y: chest.y + shift },
                    { x: chest.x + 34 + 14 * sign, y: chest.y + shift * (1.38 - .83 * belly) },
                    white, white, belly);
            }
        }
        if (curl) {
            g.globalAlpha = curl;
            leg(g, hip, { x: hip.x - 55, y: hip.y + 40 },
                { x: hip.x - 121, y: hip.y + 80 }, coat, white, false, 1.15);
        }
        g.globalAlpha = feather(.13, .5, show);
        const shadow = g.createRadialGradient(head.x + 14, head.y + 10, 45, head.x + 14, head.y + 10, 108);
        shadow.addColorStop(0, '#48281b77');
        shadow.addColorStop(1, '#48281b00');
        oval(g, shadow, head.x + 14, head.y + 10, 108, 108);
        face(g, coat, color, head, angle, m.lick, m.twitch);
        if (m.wash > .005 || curl) {
            g.globalAlpha = Math.max(m.wash - m.chestLick, curl);
            const toe = { x: head.x + 6 + 30 * curl - 34 * m.wipe,
                y: head.y + 80 - 30 * curl - 97 * m.wipe + 8 * m.twitch };
            leg(g, chest, { x: chest.x - 5, y: chest.y + 106 }, toe, white, white, false, .91);
        }
        g.restore();
    }
    return { draw };
})();
