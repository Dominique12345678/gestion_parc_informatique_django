/* Un MacBook Pro 14 modélisé en code (unité : 10 cm). dessiner({p, ouverture}) donne toujours la même image pour les mêmes valeurs. */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const L = 3.126, P = 2.212, H = .112, PIED = .03, EC = .044, R = .13, rad = T.MathUtils.degToRad;
const ENCRE = '#111a22', JAUNE = '#ffd21f';
const PLAN = [ // une prise de vue par étape : azimut, hauteur, distance, cible, angle de l'écran
    {az: -30, el: 17, d: 7.1, c: [0, .82, -.25], a: 108},
    {az: -157, el: 13, d: 6.5, c: [0, .98, -1.05], a: 101},
    {az: -340, el: 11, d: 6.3, c: [0, .98, -.75], a: 106},
    {az: -383, el: 14, d: 6.6, c: [0, .95, -.7], a: 106},
    {az: -329, el: 27, d: 7.1, c: [0, .62, -.25], a: 112},
    {az: -360, el: 7, d: 6.3, c: [0, 1, -.8], a: 104},
];
const doux = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

function rond(l, p, r) {
    const s = new T.Shape(), x = -l / 2, y = -p / 2;
    s.moveTo(x + r, y); s.lineTo(x + l - r, y); s.absarc(x + l - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + l, y + p - r); s.absarc(x + l - r, y + p - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + p); s.absarc(x + r, y + p - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return s;
}
function dalle(l, p, h, r, b, seg = 14) { // plaque aux bords adoucis, posée à y = 0
    const g = new T.ExtrudeGeometry(rond(l - 2 * b, p - 2 * b, Math.max(.001, r - b)), {depth: h - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: seg});
    return g.translate(0, 0, b).rotateX(-Math.PI / 2);
}
function feuille(l, p, r) { // surface plate avec coordonnées de texture 0 à 1
    const g = new T.ShapeGeometry(rond(l, p, r), 14), q = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < q.count; i++) uv.setXY(i, q.getX(i) / l + .5, q.getY(i) / p + .5);
    return g;
}
function toile(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

const RANGS = [
    [['esc', 1.5], ...Array.from({length: 12}, (_, i) => ['F' + (i + 1), 1]), ['', 1]],
    [...['@', '&', 'é', '"', "'", '(', '§', 'è', '!', 'ç', 'à', ')', '-'].map(x => [x, 1]), ['⌫', 1.5]],
    [['⇥', 1.5], ...'AZERTYUIOP^$'.split('').map(x => [x, 1]), ['⏎', 1]],
    [['⇪', 1.75], ...'QSDFGHJKLMù`'.split('').map(x => [x, 1]), ['', .75]],
    [['⇧', 1.25], ...'<WXCVBN,;:='.split('').map(x => [x, 1]), ['⇧', 2.25]],
    [['fn', 1], ['⌃', 1], ['⌥', 1], ['⌘', 1.25], ['', 5], ['⌘', 1.25], ['⌥', 1], ['◂', 1], ['▴▾', 1], ['▸', 1]],
];

function decor(rendu) { // studio photo : grandes boîtes à lumière et un filet jaune
    const s = new T.Scene(), boite = (c, i, x, y, z, l, h) => { const m = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new T.Mesh(new T.SphereGeometry(20), new T.MeshBasicMaterial({color: '#1a242e', side: T.BackSide})));
    boite('#ffffff', 7, 0, 9, 1, 9, 5); boite('#dfeaff', 6, -9, 3.5, 3, 2.2, 8); boite('#ffffff', 5, 9, 4, -2, 2, 8); boite('#ffffff', 5, 2, 4, -10, 9, 2.4); boite(JAUNE, 5, -7, -1.4, -6, 3, .8); boite('#eaf0f6', 1.5, 1, -1.5, -11, 14, 5); boite('#ffffff', 5, -7, 1.6, -10, 4, 3); boite('#ffffff', 1.6, 0, 3, 11, 12, 3);
    const g = new T.PMREMGenerator(rendu), t = g.fromScene(s, .025).texture; g.dispose(); return t;
}

function etiquette(qr, police) {
    return toile(1500, 620, (c, w, h) => {
        c.fillStyle = JAUNE; c.beginPath(); c.roundRect(0, 0, w, h, 70); c.fill();
        c.fillStyle = '#7c858d'; c.beginPath(); c.arc(95, h / 2, 40, 0, 7); c.fill(); c.lineWidth = 12; c.strokeStyle = ENCRE; c.stroke();
        c.fillStyle = '#fff'; c.beginPath(); c.roundRect(200, 70, 480, 480, 24); c.fill();
        c.fillStyle = ENCRE; const u = 432 / qr.length; qr.forEach((l, y) => [...l].forEach((b, x) => b === '1' && c.fillRect(224 + x * u, 94 + y * u, u + .5, u + .5)));
        c.font = `750 112px "${police}", sans-serif`; c.fillText('MacBook', 750, 245); c.fillText('Pro 14', 750, 360); c.font = '600 76px "IBM Plex Mono", monospace'; c.fillText('MBP-14-1200', 750, 480);
    });
}

export function creerMac(canvas, {qr, images, police = 'Archivo', sol: avecSol = true, garder = false}) {
    const rendu = new T.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: garder});
    rendu.toneMapping = T.NeutralToneMapping; rendu.toneMappingExposure = 1;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 60); scene.environment = decor(rendu);

    const alu = new T.MeshStandardMaterial({color: '#c3c9cf', metalness: 1, roughness: .33}), alu2 = new T.MeshStandardMaterial({color: '#b9c0c7', metalness: 1, roughness: .26});
    const noir = new T.MeshStandardMaterial({color: '#08090b', roughness: .55}), creux = new T.MeshStandardMaterial({color: '#3a4046', metalness: .8, roughness: .5});
    const touche = new T.MeshStandardMaterial({color: '#101216', roughness: .5}), verre = new T.MeshStandardMaterial({color: '#020304', roughness: .08, envMapIntensity: .55});
    const mac = new T.Group(), dessus = PIED + H;
    const pose = (g, m, x, y, z, parent = mac) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
    const plat = (l, p, r) => feuille(l, p, r).rotateX(-Math.PI / 2);

    // Châssis
    pose(dalle(L, P, H, R, .024, 20), alu, 0, PIED, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) pose(new T.CylinderGeometry(.1, .09, PIED + .01, 24), noir, x * (L / 2 - .25), PIED / 2, z * (P / 2 - .22));
    pose(plat(.62, .05, .024), creux, 0, dessus + .0006, P / 2 - .034); // encoche pour ouvrir
    const TL = 2.74, TP = 1.12, tz = -.33; // clavier
    pose(plat(TL + .04, TP + .04, .05), noir, 0, dessus + .0006, tz);
    const u = TL / 14.5, v = TP / 6, j = .02, geos = [], cache = {};
    RANGS.forEach((rang, y) => { let x = 0; rang.forEach(([nom, k]) => {
        const l = k * u - j, moities = nom === '▴▾' ? 2 : 1;
        for (let m = 0; m < moities; m++) { const p = v / moities - j * (moities === 2 ? .7 : 1), cle = l.toFixed(3) + p.toFixed(3); cache[cle] ||= dalle(l, p, .022, .022, .005, 5); geos.push(cache[cle].clone().translate(-TL / 2 + (x + k / 2) * u, dessus, tz - TP / 2 + (y + (m + .5) / moities) * v)); }
        x += k; }); });
    pose(mergeGeometries(geos), touche, 0, 0, 0);
    const lettres = toile(2048, Math.round(2048 * TP / TL), (c, w, h) => { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; const a = w / 14.5, b = h / 6;
        RANGS.forEach((rang, y) => { let x = 0; rang.forEach(([nom, k]) => { c.font = `500 ${nom.length > 1 ? 34 : 50}px "${police}", "Segoe UI Symbol", sans-serif`; if (nom === '▴▾') { c.fillText('▴', (x + .5) * a, (y + .27) * b); c.fillText('▾', (x + .5) * a, (y + .74) * b); } else c.fillText(nom, (x + k / 2) * a, (y + .52) * b); x += k; }); }); });
    const lum = new T.MeshBasicMaterial({map: lettres, transparent: true, opacity: .85, toneMapped: false, depthWrite: false});
    pose(plat(TL, TP, .01), lum, 0, dessus + .0228, tz).renderOrder = 2;
    const grille = toile(64, 512, (c, w, h) => { c.fillStyle = '#23282d'; for (let y = 0; y < 64; y++) for (let x = 0; x < 8; x++) { c.beginPath(); c.arc(x * 8 + 4 + (y % 2) * 2 - 1, y * 8 + 4, 2.1, 0, 7); c.fill(); } });
    for (const s of [-1, 1]) pose(plat(.11, TP, .01), new T.MeshStandardMaterial({map: grille, transparent: true, metalness: .6, roughness: .6, depthWrite: false}), s * (TL / 2 + .1), dessus + .0008, tz);
    pose(plat(1.32, .8, .05), creux, 0, dessus + .0005, .665); pose(plat(1.31, .79, .046), alu2, 0, dessus + .0011, .665); // pavé tactile
    const prise = (cote, z, l, h) => { const o = pose(feuille(l, h, h / 2.2), noir, cote * (L / 2 + .0008), PIED + H / 2, z); o.rotation.y = cote * Math.PI / 2; };
    [[-.84, .19, .034], [-.55, .09, .032], [-.38, .09, .032], [.02, .036, .036]].forEach(a => prise(-1, ...a)); [[-.82, .15, .045], [-.55, .09, .032], [-.3, .24, .022]].forEach(a => prise(1, ...a));

    // Écran : pivote autour de la charnière
    const pivot = new T.Group(); pivot.position.set(0, dessus + .004, -P / 2 + .05); mac.add(pivot);
    const barre = pose(new T.CylinderGeometry(.036, .036, 2.5, 20), noir, 0, dessus - .012, -P / 2 + .035); barre.rotation.z = Math.PI / 2;
    const pl = P - .05; pose(dalle(L, pl, EC, R, .014, 20), alu, 0, 0, pl / 2, pivot);
    const face = (g, m, y, z) => { const o = pose(g, m, 0, y, z, pivot); o.rotation.x = Math.PI / 2; return o; };
    face(feuille(L - .03, pl - .03, R - .015), verre, -.0012, pl / 2);
    const el = 2.99, eh = el * 1325 / 2048, uni = {b: {value: null}, t: {value: 0}, feu: {value: 1}};
    const ecran = new T.MeshStandardMaterial({color: '#000', roughness: .1, envMapIntensity: .16, emissive: '#fff', emissiveIntensity: 1});
    ecran.onBeforeCompile = s => { s.uniforms.ecB = uni.b; s.uniforms.ecT = uni.t; s.uniforms.ecF = uni.feu;
        s.fragmentShader = 'uniform sampler2D ecB;uniform float ecT;uniform float ecF;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `
        vec2 q = vEmissiveMapUv; vec3 vue = q.y < ecT ? texture2D(ecB, vec2(q.x, q.y + 1. - ecT)).rgb : texture2D(emissiveMap, vec2(q.x, q.y - ecT)).rgb;
        totalEmissiveRadiance *= vue * ecF;`); };
    ecran.emissiveMap = new T.Texture(); face(feuille(el, eh, .035), ecran, -.0024, .1 + eh / 2);
    pose(new T.CircleGeometry(.011, 20), new T.MeshStandardMaterial({color: '#16202c', roughness: .1}), 0, -.0026, pl - .052, pivot).rotation.x = Math.PI / 2;
    const tag = pose(feuille(1.5, .62, .07), new T.MeshPhysicalMaterial({map: etiquette(qr, police), roughness: .5, clearcoat: .35, clearcoatRoughness: .3, envMapIntensity: .9, emissive: '#fff', emissiveIntensity: .28}), 0, EC + .003, pl / 2, pivot); tag.material.emissiveMap = tag.material.map;
    tag.rotation.set(-Math.PI / 2, 0, Math.PI - rad(4));
    scene.add(mac);

    // Sol brillant : une copie retournée, vue à travers un sol presque opaque
    const reflet = mac.clone(); reflet.scale.y = -1; scene.add(reflet);
    const pivot2 = reflet.children.find(o => o.type === 'Group');
    const halo = toile(512, 512, (c, w) => { const g = c.createRadialGradient(256, 256, 0, 256, 256, 256); g.addColorStop(0, 'rgba(78,100,120,.62)'); g.addColorStop(.45, 'rgba(45,60,74,.3)'); g.addColorStop(1, 'rgba(17,26,34,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
    const ombre = toile(512, 384, (c, w, h) => { c.filter = 'blur(22px)'; c.fillStyle = 'rgba(3,6,9,.95)'; c.beginPath(); c.roundRect(62, 62, w - 124, h - 124, 40); c.fill(); });
    const sol = (g, o, y, ordre) => { const m = new T.Mesh(g.rotateX(-Math.PI / 2), new T.MeshBasicMaterial({transparent: true, depthWrite: false, toneMapped: false, ...o})); m.position.y = y; m.renderOrder = ordre; scene.add(m); };
    reflet.visible = avecSol; if (avecSol) sol(new T.PlaneGeometry(60, 60), {color: ENCRE, opacity: .86}, 0, 3); sol(new T.PlaneGeometry(13, 11), {map: halo}, .001, 4); sol(new T.PlaneGeometry(L * 1.32, P * 1.45), {map: ombre}, .002, 5);
    mac.traverse(o => { if (o.isMesh && o.material.transparent) o.renderOrder = 6; });

    const charge = new T.TextureLoader(), textures = [], pret = u => new Promise((ok, non) => charge.load(u, t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = rendu.capabilities.getMaxAnisotropy(); if (!garder) rendu.initTexture(t); ok(t); }, undefined, non));
    let w = 1, h = 1, etroit = false, perdu = false; canvas.addEventListener('webglcontextlost', () => { perdu = true; });
    const viser = (c, az, el, d) => { cam.position.set(c[0] + d * Math.cos(el) * Math.sin(az), c[1] + d * Math.sin(el), c[2] + d * Math.cos(el) * Math.cos(az)); cam.lookAt(...c); cam.aspect = w / h; };
    const api = {
        etapes: PLAN.length,
        premier: async () => { textures[0] = await pret(images[0]); },
        reste: async () => { await Promise.all(images.slice(1).map(async (x, i) => { textures[i + 1] = await pret(x); })); },
        taille(l, ht, petit, dpr = Math.min(2, devicePixelRatio)) { w = l; h = ht; etroit = petit; rendu.setPixelRatio(dpr); rendu.setSize(w, h, false); },
        /* Prise de vue libre, pour le film : tout est donné par l'appelant, rien ne dépend du temps. */
        libre({az, el, d, c, a, feu = 1, A = 0, B = A, t = 0, dx = 0, dy = 0, colle = 1, roulis = 0, marge = 0}) { // marge : bande dessinée autour du cadre
            const W = w - 2 * marge, H = h - 2 * marge; viser(c, rad(az), rad(el), d); cam.rotateZ(rad(roulis)); cam.aspect = W / H; cam.setViewOffset(W, H, -dx - marge, -dy - marge, w, h); cam.updateProjectionMatrix();
            pivot.rotation.x = pivot2.rotation.x = -rad(a); uni.feu.value = feu; lum.opacity = .15 + .7 * Math.min(1, feu);
            tag.visible = colle > 0; tag.position.y = EC + .003 + (1 - colle) * 1.5; tag.rotation.z = Math.PI - rad(4 + (1 - colle) * 22);
            textures.forEach((x, i) => { if (i !== A && i !== B) x.dispose(); }); // une ou deux images à la fois dans la carte graphique
            if (textures[A]) { ecran.emissiveMap = textures[A]; uni.b.value = textures[B]; uni.t.value = t; }
            rendu.render(scene, cam);
        },
        vide() { // vrai si rien n'est dessiné (contexte perdu, texture absente)
            const g = rendu.getContext(), x = new Uint8Array(4); if (perdu || g.isContextLost()) return true;
            for (const [i, j] of [[.5, .5], [.6, .5], [.5, .4], [.6, .4], [.65, .55], [.45, .55]]) { g.readPixels(Math.round(g.drawingBufferWidth * i), Math.round(g.drawingBufferHeight * j), 1, 1, g.RGBA, g.UNSIGNED_BYTE, x); if (x[3] > 250) return false; }
            return true;
        },
        fermer() { rendu.dispose(); rendu.forceContextLoss(); },
        dessiner({p = 0, ouverture = 1, x = 0, y = 0}) {
            p = Math.min(PLAN.length - 1, Math.max(0, p)); const i = Math.min(PLAN.length - 2, Math.floor(p)), t = doux(.12, .88, p - i), a = PLAN[i], b = PLAN[i + 1], m = (k) => a[k] + (b[k] - a[k]) * t;
            const o = doux(0, 1, ouverture), ratio = w / h, large = etroit ? 1.3 / ratio : Math.max(1.36, 2.18 / ratio), recul = 1 + .55 * Math.sin(Math.PI * t) * (Math.abs(b.az - a.az) > 90 ? .35 : .12);
            const az = rad(m('az') + x * 5 - (1 - o) * 32), el = rad(m('el') - y * 3 + (1 - o) * 14), d = m('d') * large * recul * (1 + (1 - o) * .12), c = a.c.map((q, k) => q + (b.c[k] - q) * t);
            c[1] *= .35 + .65 * o; viser(c, az, el, d);
            cam.setViewOffset(w, h, etroit ? 0 : -w * .205, etroit ? -h * .05 : -h * .02, w, h); cam.updateProjectionMatrix();
            pivot.rotation.x = pivot2.rotation.x = -rad(m('a') * o);
            const feu = doux(.42, .8, ouverture); uni.feu.value = feu; lum.opacity = .15 + .7 * feu;
            // écrans 0 à 4 : le tableau de bord passe au formulaire pendant que le Mac est de dos
            const e = p < 1 ? 0 : p < 2 ? 1 : Math.min(4, p - 1), k = Math.min(3, Math.floor(e)), g = doux(.28, .72, e - k), A = textures[k] || textures[0], B = textures[k + 1] || A;
            if (A) { ecran.emissiveMap = A; uni.b.value = B; uni.t.value = g; }
            rendu.render(scene, cam);
        },
    };
    return api;
}
