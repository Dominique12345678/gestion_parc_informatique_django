"""Indicateurs du tableau de bord. Tout est calculé depuis la base, rien n'est estimé."""
from collections import defaultdict
from datetime import datetime, time, timedelta
from statistics import median

from django.utils import timezone

from .models import Category, Device, Ticket

PERIODES = {'3': '3 mois', '6': '6 mois', '12': '12 mois'}
MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
ETATS = [('ASSIGNED', 'Assignés'), ('AVAILABLE', 'En stock'), ('MAINTENANCE', 'En maintenance'), ('BROKEN', 'Hors service')]
PRIORITES = [('HIGH', 'Haute'), ('MEDIUM', 'Moyenne'), ('LOW', 'Basse')]


def _minuit(jour):
    return timezone.make_aware(datetime.combine(jour, time.min))


def _bornes(periode, jour):
    """Débuts de tranche : semaines sur 3 mois, mois civils au-delà. La dernière borne est demain."""
    demain = jour + timedelta(days=1)
    if periode == '3':
        jours = [demain - timedelta(days=7 * n) for n in range(13, -1, -1)]
        return jours, [f'{d.day} {MOIS[d.month - 1]}' for d in jours[:-1]]
    rang = jour.year * 12 + jour.month - 1
    jours = [jour.replace(year=n // 12, month=n % 12 + 1, day=1) for n in range(rang - int(periode) + 1, rang + 1)]
    return jours + [demain], [f'{MOIS[d.month - 1]} {d.year}' for d in jours]


def _ecart(actuel, avant):
    return None if not avant or actuel is None else round((actuel - avant) / avant * 100)


def tableau(periode='12', categorie=None):
    jour, maintenant = timezone.localdate(), timezone.now()
    jours, noms = _bornes(periode, jour)
    bornes = [_minuit(d) for d in jours]
    debut, n = bornes[0], len(noms)
    avant = debut - (bornes[-1] - debut)

    appareils = Device.objects.filter(is_deleted=False)
    tickets = Ticket.objects.filter(is_deleted=False, device__is_deleted=False)
    if categorie:
        appareils, tickets = appareils.filter(category=categorie), tickets.filter(device__category=categorie)
    appareils = list(appareils.values('category_id', 'status'))
    tickets = list(tickets.select_related('device', 'assigned_to', 'report', 'report__technician'))
    premier = min((t.created_at for t in tickets), default=maintenant)
    comparable = premier <= avant + timedelta(days=31)

    def tranche(d):
        return next((i for i in range(n) if bornes[i] <= d < bornes[i + 1]), None)

    signalees, resolues, couts = [0] * n, [0] * n, [0] * n
    delais, durees = [[] for _ in range(n)], defaultdict(list)
    carte, machines, equipe = defaultdict(lambda: [0] * n), {}, defaultdict(lambda: [0, 0])
    delais_avant, cout_avant, fermetures = [], 0, []
    for t in tickets:
        rapport = getattr(t, 'report', None)
        fin = rapport.repair_date if t.is_resolved and rapport else None
        fermetures.append((t.created_at, fin if fin else (t.created_at if t.is_resolved else None)))
        i = tranche(t.created_at)
        if i is not None:
            signalees[i] += 1
            carte[t.device.category_id][i] += 1
            m = machines.setdefault(t.device_id, {'id': t.device_id, 'nom': t.device.name, 'serie': t.device.serial_number, 'n': 0, 'cout': 0})
            m['n'] += 1
            m['cout'] += int(rapport.cost) if rapport else 0
        if not t.is_resolved and t.assigned_to:
            equipe[t.assigned_to][1] += 1
        if rapport:
            j = tranche(rapport.repair_date)
            if j is not None:
                couts[j] += int(rapport.cost)
            elif avant <= rapport.repair_date < debut:
                cout_avant += int(rapport.cost)
        if fin:
            duree = max(0, (fin - t.created_at).total_seconds() / 86400)
            j = tranche(fin)
            if j is not None:
                resolues[j] += 1
                delais[j].append(duree)
                durees[t.priority].append({'j': round(duree, 2), 'nom': t.device.name, 'serie': t.device.serial_number})
                if rapport.technician:
                    equipe[rapport.technician][0] += 1
            elif avant <= fin < debut:
                delais_avant.append(duree)

    ouvertes = [sum(1 for a, f in fermetures if a < b and (f is None or f >= b)) for b in bornes[1:]]
    en_cours = [t for t in tickets if not t.is_resolved]
    tous = [d for x in delais for d in x]
    delai = median(tous) if tous else None
    total, marche = len(appareils), sum(a['status'] in ('ASSIGNED', 'AVAILABLE') for a in appareils)
    categories = [c for c in Category.objects.filter(is_deleted=False).order_by('name') if any(a['category_id'] == c.pk for a in appareils)]
    lignes = [{'nom': c.name, 'v': [sum(a['category_id'] == c.pk and a['status'] == e for a in appareils) for e, _ in ETATS]} for c in categories]
    rang = {'HIGH': 0, 'MEDIUM': 1, 'LOW': 2}

    return {
        'total': total, 'marche': marche, 'disponibilite': round(marche / total * 100) if total else None,
        'en_cours': len(en_cours), 'urgentes': sum(t.priority == 'HIGH' for t in en_cours),
        'sans_technicien': sum(t.assigned_to_id is None for t in en_cours),
        'delai': delai, 'delai_ecart': _ecart(delai, median(delais_avant)) if delais_avant and comparable else None,
        'cout': sum(couts), 'cout_ecart': _ecart(sum(couts), cout_avant) if comparable else None,
        'signalees': sum(signalees), 'resolues': sum(resolues),
        'stock_bas': [l['nom'] for l in lignes if l['v'][1] < 2],
        'a_traiter': [{'t': t, 'jours': (maintenant - t.created_at).days} for t in sorted(en_cours, key=lambda t: (rang.get(t.priority, 3), t.created_at))[:6]],
        'graphes': {
            'noms': noms, 'semaines': periode == '3', 'signalees': signalees, 'resolues': resolues, 'ouvertes': ouvertes, 'couts': couts,
            'medianes': [round(median(x), 2) if x else None for x in delais],
            'etats': {'series': [e for _, e in ETATS], 'lignes': sorted(lignes, key=lambda l: -sum(l['v']))},
            'carte': [{'nom': c.name, 'v': carte[c.pk]} for c in categories],
            'priorites': [{'nom': nom, 'points': durees[p], 'mediane': round(median(x['j'] for x in durees[p]), 2) if durees[p] else None} for p, nom in PRIORITES],
            'machines': sorted(machines.values(), key=lambda m: (-m['n'], -m['cout']))[:6],
            'equipe': sorted(({'nom': u.get_full_name() or u.username, 'v': v} for u, v in equipe.items()), key=lambda e: -sum(e['v'])),
        },
    }
