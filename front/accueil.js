/* Relie le défilement de l'accueil au MacBook 3D. Compilation : voir front/LISEZMOI.md */
import {creerMac} from './mac3d.js';
const tour = document.getElementById('tour'), scene = tour.querySelector('.scene'), canvas = scene.querySelector('canvas'), etapes = [...tour.querySelectorAll('article')];
const calme = matchMedia('(prefers-reduced-motion:reduce)'), petit = matchMedia('(max-width:60rem)');
(async () => {
    await Promise.all(['750 40px Archivo', '600 40px "IBM Plex Mono"'].map(f => document.fonts.load(f).catch(() => 0)));
    const mac = creerMac(canvas, JSON.parse(document.getElementById('mac-donnees').textContent));
    let p = 0, vise = 0, x = 0, y = 0, sx = 0, sy = 0, debut = null, visible = true, boucle = 0, avant = 0;
    const mesurer = () => {
        const bas = petit.matches ? scene.offsetHeight : 0, ligne = bas + (innerHeight - bas) / 2, c = etapes.map(e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 - ligne; });
        let i = c.findIndex(v => v > 0); i = i < 0 ? c.length : i; vise = i === 0 ? 0 : i === c.length ? c.length - 1 : i - 1 + -c[i - 1] / (c[i] - c[i - 1]);
        if (calme.matches) vise = Math.round(vise);
    };
    const image = t => {
        boucle = 0; if (!visible) return; debut ??= t; const dt = Math.min(50, t - avant || 16), f = calme.matches ? 1 : 1 - Math.exp(-dt / 130); avant = t;
        p += (vise - p) * f; sx += (x - sx) * f * .6; sy += (y - sy) * f * .6;
        const ouverture = calme.matches ? 1 : Math.min(1, (t - debut) / 2300);
        mac.dessiner({p, ouverture, x: sx, y: sy});
        if (ouverture < 1 || Math.abs(vise - p) > .0004 || Math.abs(x - sx) + Math.abs(y - sy) > .002) relance();
    };
    const relance = () => { boucle ||= requestAnimationFrame(image); };
    const cadrer = () => { mac.taille(scene.clientWidth, scene.clientHeight, petit.matches); mesurer(); relance(); };
    await mac.premier(); cadrer(); p = vise; scene.classList.add('pret');
    new ResizeObserver(cadrer).observe(scene);
    addEventListener('scroll', () => { mesurer(); relance(); }, {passive: true});
    if (matchMedia('(hover:hover)').matches && !calme.matches) tour.addEventListener('pointermove', e => { x = e.clientX / innerWidth * 2 - 1; y = e.clientY / innerHeight * 2 - 1; relance(); });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) relance(); }).observe(scene);
    canvas.addEventListener('webglcontextlost', () => tour.classList.add('plat'));
    window.mac3d = mac; mac.reste().then(relance);
})().catch(e => { console.warn('3D indisponible', e); tour.classList.add('plat'); });
