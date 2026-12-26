/* Graphiques du tableau de bord. SVG dessiné à la largeur réelle, données fournies par core_app/stats.py. */
(() => {
const G = JSON.parse(document.getElementById('graphes').textContent), HISTO = document.currentScript.dataset.histo;
const NS = 'http://www.w3.org/2000/svg', nf = new Intl.NumberFormat('fr-FR'), jf = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1});
const fcfa = v => nf.format(v) + ' FCFA', jours = v => jf.format(v) + ' j', pannes = v => v + (v > 1 ? ' pannes' : ' panne');
const court = v => v >= 1e6 ? jf.format(v / 1e6) + ' M' : v >= 1e4 ? nf.format(Math.round(v / 1e3)) + ' k' : nf.format(v);
const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
let premiere = true;

const el = (p, nom, a = {}, texte) => { const e = document.createElementNS(NS, nom); for (const k in a) e.setAttribute(k, a[k]); if (texte != null) e.textContent = texte; p.append(e); return e; };
const svg = (hote, w, h, titre) => el(hote, 'svg', {width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: 'group', 'aria-label': titre});
const html = (p, nom, cls, texte) => { const e = document.createElement(nom); if (cls) e.className = cls; if (texte != null) e.textContent = texte; p.append(e); return e; };
const legende = (hote, items) => { const u = html(hote, 'ul', 'lg'); items.forEach(([n, c, ligne]) => { const li = html(u, 'li'); html(li, 'i', ligne ? 'ln' : '').style.background = c; li.append(n); }); };
const barre = (x, y, w, h, r) => { r = Math.min(r, w, h / 2); return `M${x} ${y}h${w - r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${r - w}z`; };
const colonne = (x, base, w, h, r) => { r = Math.min(r, h, w / 2); return `M${x} ${base}v${r - h}a${r} ${r} 0 0 1 ${r} ${-r}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - r}z`; };
const echelle = max => { max = max || 1; const p = 10 ** Math.floor(Math.log10(max / 4)); const pas = Math.max(max < 4 ? 1 : 0, [1, 2, 2.5, 5, 10].map(k => k * p).find(k => max / k <= 4.4)); const t = []; for (let v = 0; v < max + pas; v += pas) { t.push(v); if (v >= max) break; } return t; };
const coupe = (t, w) => t.length * 7.4 > w ? t.slice(0, Math.max(3, Math.floor(w / 7.4) - 1)) + '…' : t;

/* Infobulle : la valeur d'abord, le nom ensuite. */
const bulle = html(document.body, 'div', 'tip'); bulle.hidden = true;
function montrer(cible, titre, lignes) {
    bulle.replaceChildren(); html(bulle, 'p', '', titre);
    lignes.forEach(([v, n, c]) => { const d = html(bulle, 'div'); if (c) html(d, 'i').style.background = c; html(d, 'b', '', v); if (n) html(d, 'span', '', n); });
    bulle.hidden = false;
    const r = cible.getBoundingClientRect(), b = bulle.getBoundingClientRect();
    bulle.style.left = Math.max(8, Math.min(innerWidth - b.width - 8, r.x + r.width / 2 - b.width / 2)) + 'px';
    bulle.style.top = (r.y - b.height - 8 > 8 ? r.y - b.height - 8 : r.bottom + 8) + 'px';
}
const cacher = () => { bulle.hidden = true; };
function survol(zone, titre, lignes, entre, sort) {
    zone.setAttribute('aria-label', `${titre} : ${lignes.map(l => `${l[0]} ${l[1] || ''}`.trim()).join(', ')}`);
    if (!zone.hasAttribute('role')) zone.setAttribute('role', 'img');
    const on = () => { montrer(zone, titre, lignes); entre && entre(); }, off = () => { cacher(); sort && sort(); };
    zone.addEventListener('pointerenter', on); zone.addEventListener('pointerleave', off); zone.addEventListener('focus', on); zone.addEventListener('blur', off);
}
addEventListener('scroll', cacher, {passive: true});

const reperes = (s, noms, X, H, w, place) => { const saut = Math.ceil(noms.length * 46 / place); noms.forEach((n, i) => { if ((noms.length - 1 - i) % saut) return; el(s, 'text', {x: X(i), y: H - 6, 'text-anchor': 'middle', class: 'ax'}, G.semaines ? n : n.split(' ')[0]); }); };
const grille = (s, t, Y, g, w, f = nf.format) => t.forEach(v => { el(s, 'line', {x1: g, x2: w, y1: Y(v), y2: Y(v), class: v ? 'gr' : 'base'}); el(s, 'text', {x: g - 8, y: Y(v) + 4, 'text-anchor': 'end', class: 'ax'}, f(v)); });

const DESSIN = {
    flux(hote, w) {
        const H = 268, g = 34, dr = 12, n = G.noms.length, t = echelle(Math.max(...G.signalees, ...G.resolues)), haut = t.at(-1);
        legende(hote, [['Signalées', 'var(--s-in)', 1], ['Résolues', 'var(--s-out)', 1]]);
        const s = svg(hote, w, H, 'Pannes signalées et résolues'), X = i => g + 14 + (w - g - dr - 28) * i / (n - 1), Y = v => H - 28 - (H - 40) * v / haut;
        grille(s, t, Y, g, w); reperes(s, G.noms, X, H, w, w - g);
        const curseur = el(s, 'line', {y1: 12, y2: H - 28, class: 'cur', visibility: 'hidden'});
        const trace = d => d.map((v, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(v)}`).join('');
        el(s, 'path', {d: trace(G.resolues) + `L${X(n - 1)} ${Y(0)}L${X(0)} ${Y(0)}z`, fill: 'var(--s-out)', opacity: .1});
        [[G.resolues, 'var(--s-out)'], [G.signalees, 'var(--s-in)']].forEach(([d, c]) => {
            el(s, 'path', {d: trace(d), class: 'li' + (premiere ? ' trace' : ''), pathLength: 1, stroke: c});
            el(s, 'circle', {cx: X(n - 1), cy: Y(d[n - 1]), r: 4.5, fill: c, class: 'pt'});
        });
        const pas = (w - g - dr - 28) / (n - 1);
        G.noms.forEach((nom, i) => { const z = el(s, 'rect', {x: X(i) - pas / 2, y: 0, width: pas, height: H, fill: 'transparent', tabindex: 0});
            survol(z, G.semaines ? `Semaine du ${nom}` : nom, [[G.signalees[i], 'signalées', 'var(--s-in)'], [G.resolues[i], 'résolues', 'var(--s-out)'], [G.ouvertes[i], 'encore ouvertes à la fin']],
                () => { curseur.setAttribute('x1', X(i)); curseur.setAttribute('x2', X(i)); curseur.setAttribute('visibility', 'visible'); }, () => curseur.setAttribute('visibility', 'hidden')); });
    },
    etats(hote, w) {
        const C = ['var(--v1)', 'var(--v2)', 'var(--v3)', 'var(--v4)'], L = G.etats.lignes, max = Math.max(1, ...L.map(l => l.v.reduce((a, b) => a + b, 0)));
        legende(hote, G.etats.series.map((n, i) => [n, C[i]]));
        const p = 62, s = svg(hote, w, L.length * p, 'État du matériel par catégorie');
        L.forEach((l, k) => {
            const tot = l.v.reduce((a, b) => a + b, 0), y = k * p + 26, plein = w - 34; let x = 0;
            el(s, 'text', {x: 0, y: y - 8, class: 'nm'}, l.nom);
            const der = l.v.reduce((a, v, i) => v ? i : a, 0);
            l.v.forEach((v, i) => { if (!v) return; const lw = plein * v / max - (i === der ? 0 : 2);
                const b = el(s, 'path', {d: i === der ? barre(x, y, lw, 22, 4) : `M${x} ${y}h${lw}v22h${-lw}z`, fill: C[i], class: 'mk', tabindex: 0});
                if (lw > 24) el(s, 'text', {x: x + 8, y: y + 15.5, class: 'in' + (i === 2 ? ' nuit' : '')}, v);
                survol(b, l.nom, [[v, G.etats.series[i].toLowerCase(), C[i]], [Math.round(v / tot * 100) + ' %', 'de la catégorie']]); x += lw + 2; });
            el(s, 'text', {x: x + 6, y: y + 16, class: 'vl'}, tot);
        });
    },
    couts(hote, w) {
        const H = 252, g = 46, n = G.noms.length, t = echelle(Math.max(...G.couts)), Y = v => H - 28 - (H - 46) * v / t.at(-1), s = svg(hote, w, H, 'Coût des réparations');
        const pas = (w - g) / n, X = i => g + pas * (i + .5), lw = Math.min(24, pas * .62), haut = G.couts.indexOf(Math.max(...G.couts));
        grille(s, t, Y, g, w, court); reperes(s, G.noms, X, H, w, w - g);
        G.couts.forEach((v, i) => { const m = v ? el(s, 'path', {d: colonne(X(i) - lw / 2, Y(0), lw, Y(0) - Y(v), 4), fill: 'var(--v1)', class: 'mk'}) : null;
            if (v && i === haut) el(s, 'text', {x: Math.min(X(i), w - 18), y: Y(v) - 6, 'text-anchor': 'middle', class: 'vl'}, court(v));
            const z = el(s, 'rect', {x: X(i) - pas / 2, y: 0, width: pas, height: H - 26, fill: 'transparent', tabindex: 0});
            survol(z, G.semaines ? `Semaine du ${G.noms[i]}` : G.noms[i], [[fcfa(v), ''], [G.resolues[i], G.resolues[i] > 1 ? 'réparations' : 'réparation']], () => m && m.classList.add('on'), () => m && m.classList.remove('on')); });
    },
    carte(hote, w) {
        const etroit = w < 480, g = etroit ? 0 : 172, n = G.noms.length, L = G.carte, h = etroit ? 58 : 50, dy = etroit ? 20 : 0, H = L.length * h + 26, s = svg(hote, w, H, 'Pannes par catégorie et par période');
        const pas = (w - g) / n, max = Math.max(1, ...L.flatMap(l => l.v));
        L.forEach((l, k) => { el(s, 'text', {x: 0, y: k * h + (etroit ? 14 : 30), class: 'nm'}, etroit ? l.nom : coupe(l.nom, g + 8));
            l.v.forEach((v, i) => { const q = v ? Math.min(5, Math.ceil(v / max * 5)) : 0;
                const c = el(s, 'rect', {x: g + i * pas + 1, y: k * h + 1 + dy, width: pas - 2, height: h - 2 - dy, rx: 4, fill: `var(--q${q})`, class: 'mk', tabindex: 0});
                if (v && pas > 22) el(s, 'text', {x: g + (i + .5) * pas, y: k * h + dy + (h - dy) / 2 + 5, 'text-anchor': 'middle', class: 'in q' + q}, v);
                survol(c, l.nom, [[pannes(v), G.semaines ? `semaine du ${G.noms[i]}` : G.noms[i]]]); }); });
        reperes(s, G.noms, i => g + (i + .5) * pas, H, w, w - g);
    },
    delais(hote, w) {
        const P = G.priorites, tous = P.flatMap(p => p.points.map(x => x.j)); if (!tous.length) return vide(hote);
        const g = 68, h = 74, H = h * 3 + 26, t = echelle(Math.max(...tous)), X = v => g + 8 + (w - g - 20) * v / t.at(-1), s = svg(hote, w, H, 'Délai de réparation par priorité');
        t.forEach(v => { el(s, 'line', {x1: X(v), x2: X(v), y1: 0, y2: H - 24, class: v ? 'gr' : 'base'}); el(s, 'text', {x: X(v), y: H - 6, 'text-anchor': 'middle', class: 'ax'}, jf.format(v)); });
        P.forEach((p, k) => { const y = k * h + 42; el(s, 'text', {x: 0, y: y + 5, class: 'nm'}, p.nom);
            p.points.forEach((d, i) => { const c = el(s, 'circle', {cx: X(d.j), cy: y + ((i * 7) % 13 - 6) * 2.1, r: 4, fill: 'var(--v1)', class: 'dot2'});
                survol(c, d.nom, [[jours(d.j), d.serie]]); });
            if (p.mediane != null) { el(s, 'line', {x1: X(p.mediane), x2: X(p.mediane), y1: y - 19, y2: y + 19, class: 'med'}); el(s, 'text', {x: X(p.mediane), y: y - 24, 'text-anchor': 'middle', class: 'vl'}, jours(p.mediane)); } });
    },
    machines(hote, w) {
        if (!G.machines.length) return vide(hote);
        const p = 43, max = G.machines[0].n, s = svg(hote, w, G.machines.length * p, 'Appareils les plus en panne');
        G.machines.forEach((m, k) => { const y = k * p, a = el(s, 'a', {href: HISTO.replace('/0/', `/${m.id}/`), class: 'lk', role: 'link'});
            el(a, 'rect', {x: 0, y, width: w, height: p, fill: 'transparent'});
            const t = el(a, 'text', {x: 0, y: y + 14, class: 'nm'}, m.nom + ' '); el(t, 'tspan', {class: 'ax mono'}, m.serie);
            const lw = Math.max(6, (w - 30) * m.n / max); el(a, 'path', {d: barre(0, y + 21, lw, 12, 4), fill: 'var(--v1)', class: 'mk'}); el(a, 'text', {x: lw + 7, y: y + 32, class: 'vl'}, m.n);
            survol(a, `${m.nom}, ${m.serie}`, [[pannes(m.n), ''], [fcfa(m.cout), 'de réparations']]); });
    },
    equipe(hote, w) {
        if (!G.equipe.length) return vide(hote);
        const C = ['var(--s-out)', 'var(--s-in)'], noms = ['Terminées', 'En cours'], p = 50, max = Math.max(...G.equipe.map(e => e.v[0] + e.v[1]));
        legende(hote, noms.map((n, i) => [n, C[i]])); const s = svg(hote, w, G.equipe.length * p, 'Travail des techniciens');
        G.equipe.forEach((e, k) => { const y = k * p + 22; let x = 0; el(s, 'text', {x: 0, y: y - 7, class: 'nm'}, e.nom);
            e.v.forEach((v, i) => { if (!v) return; const lw = Math.max(5, (w - 60) * v / max), fin = i || !e.v[1]; const b = el(s, 'path', {d: fin ? barre(x, y, lw, 14, 4) : `M${x} ${y}h${lw}v14h${-lw}z`, fill: C[i], class: 'mk', tabindex: 0});
                survol(b, e.nom, [[v, noms[i].toLowerCase(), C[i]]]); x += lw + 2; });
            el(s, 'text', {x: x + 5, y: y + 12, class: 'vl'}, e.v[1] ? `${e.v[0]} + ${e.v[1]}` : e.v[0]); });
    },
};
const vide = hote => html(hote, 'p', 'empty', 'Aucune donnée sur cette période.');

const TABLE = {
    flux: () => [['Période', 'Signalées', 'Résolues', 'Encore ouvertes'], G.noms.map((n, i) => [n, G.signalees[i], G.resolues[i], G.ouvertes[i]])],
    etats: () => [['Catégorie', ...G.etats.series], G.etats.lignes.map(l => [l.nom, ...l.v])],
    couts: () => [['Période', 'Coût en FCFA'], G.noms.map((n, i) => [n, nf.format(G.couts[i])])],
    carte: () => [['Période', ...G.carte.map(l => l.nom)], G.noms.map((n, i) => [n, ...G.carte.map(l => l.v[i])])],
    delais: () => [['Priorité', 'Réparations', 'Médiane'], G.priorites.map(p => [p.nom, p.points.length, p.mediane == null ? 'Aucune' : jours(p.mediane)])],
    machines: () => [['Appareil', 'Pannes', 'Coût'], G.machines.map(m => [`${m.nom}, ${m.serie}`, m.n, nf.format(m.cout)])],
    equipe: () => [['Technicien', 'Terminées', 'En cours'], G.equipe.map(e => [e.nom, ...e.v])],
};
let tableaux = false;
function peindre(hote) {
    const w = Math.floor(hote.clientWidth); if (!w) return; hote.replaceChildren(); cacher();
    if (!tableaux) return DESSIN[hote.dataset.chart](hote, w);
    const [tete, lignes] = TABLE[hote.dataset.chart](), t = html(html(hote, 'div', 'data'), 'table'), r = html(html(t, 'thead'), 'tr'), b = html(t, 'tbody');
    tete.forEach(x => html(r, 'th', '', x).scope = 'col'); lignes.forEach(l => { const tr = html(b, 'tr'); l.forEach(x => html(tr, 'td', '', x)); });
}
function etincelle(hote) {
    const d = G[hote.dataset.spark], w = hote.clientWidth, h = 36, max = Math.max(1, ...d.map(v => v || 0)), X = i => 4 + (w - 10) * i / (d.length - 1), Y = v => h - 4 - (h - 9) * v / max; hote.replaceChildren();
    const s = el(hote, 'svg', {width: w, height: h, 'aria-hidden': true}), pts = d.map((v, i) => [i, v]).filter(p => p[1] != null); if (!pts.length) return;
    el(s, 'path', {d: pts.map(([i, v], k) => `${k ? 'L' : 'M'}${X(i)} ${Y(v)}`).join(''), class: 'li pale'}); const [i, v] = pts.at(-1); el(s, 'circle', {cx: X(i), cy: Y(v), r: 4, fill: 'var(--v1)', class: 'pt'});
}
const graphes = [...document.querySelectorAll('[data-chart]')], traits = [...document.querySelectorAll('[data-spark]')], largeurs = new WeakMap();
const veille = new ResizeObserver(es => es.forEach(({target: c}) => { if (largeurs.get(c) === c.clientWidth) return; largeurs.set(c, c.clientWidth); c.dataset.chart ? peindre(c) : etincelle(c); }));
[...graphes, ...traits].forEach(c => veille.observe(c));
setTimeout(() => { premiere = false; }, 900); if (calme) premiere = false;

document.querySelectorAll('[data-nombre]').forEach(e => { e.firstChild.textContent = nf.format(+e.dataset.nombre) + ' '; });
const vue = document.getElementById('vue');
vue.addEventListener('click', () => { tableaux = !tableaux; vue.setAttribute('aria-pressed', tableaux); vue.textContent = tableaux ? 'Voir les graphiques' : 'Voir les tableaux'; graphes.forEach(peindre); });
const form = document.querySelector('.filters'); form.addEventListener('change', () => form.requestSubmit());
})();
