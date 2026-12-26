"""Deux ans d'activité fictive pour la démonstration. Tirage fixe : le résultat est toujours le même."""
import random
from datetime import timedelta

from django.utils import timezone

from .models import Category, Device, DeviceHistory, MaintenanceReport, Role, Ticket, User

EQUIPE = [('mawuli', 'Mawuli', 'Tetteh', Role.TECHNICIAN), ('edem', 'Edem', 'Kpodar', Role.TECHNICIAN)] + [
    (login, prenom, nom, Role.USER) for login, prenom, nom in [
        ('sena', 'Sena', 'Ayivi'), ('koffi', 'Koffi', 'Adjavon'), ('akouvi', 'Akouvi', 'Lawani'), ('selom', 'Selom', 'Gbedema'),
        ('dela', 'Dela', 'Amegan'), ('elom', 'Elom', 'Wilson'), ('mablé', 'Mablé', 'Sossou'), ('folly', 'Folly', 'Ekoué'), ('ayélé', 'Ayélé', 'Tossou')]]

# catégorie : (modèle, préfixe de série, quantité), poids des pannes, (panne, réparation, coût moyen en FCFA)
PARC = {
    'Ordinateurs portables': ([('MacBook Pro 14', 'MBP-14', 5), ('Dell Latitude 5440', 'DL-5440', 6), ('HP EliteBook 840', 'HP-840', 4), ('Lenovo ThinkPad T14', 'LN-T14', 3)], 3.2, [
        ('La batterie ne tient plus la charge.', 'Batterie remplacée, autonomie testée.', 32000), ('Le clavier ne répond plus.', 'Clavier remplacé.', 24000),
        ("L'ordinateur est devenu très lent.", 'Disque nettoyé, système mis à jour.', 0), ('Le ventilateur fait du bruit.', 'Ventilateur nettoyé, pâte thermique refaite.', 8000), ("L'écran reste noir au démarrage.", "Nappe d'écran remplacée.", 41000)]),
    'Écrans': ([('Dell P2422H', 'DP-2422', 6), ('LG 27UP600', 'LG-27UP', 3)], 0.8, [
        ("L'écran clignote.", 'Câble vidéo remplacé.', 5000), ("L'écran ne s'allume plus.", "Bloc d'alimentation remplacé.", 18000)]),
    'Imprimantes': ([('HP LaserJet M404', 'HP-M404', 4), ('Epson EcoTank L3250', 'EP-3250', 3)], 3.8, [
        ('Bourrage papier à répétition.', "Rouleau d'entraînement remplacé.", 9000), ('Des traces noires sur les pages.', 'Tambour remplacé.', 27000), ("L'imprimante n'est plus visible sur le réseau.", 'Adresse réseau fixée.', 0)]),
    'Réseau': ([('Switch Cisco CBS250', 'CS-250', 3), ('Routeur MikroTik hAP', 'MK-HAP', 4)], 1.1, [
        ('Coupures réseau dans la journée.', 'Configuration refaite, câble remplacé.', 6000), ("Un port ne fonctionne plus.", 'Port désactivé, poste déplacé.', 0)]),
}


def remplir(mot_de_passe, mois=24, nombre=250):
    """Ajoute du matériel, des comptes et des pannes réparties sur `mois` mois."""
    r, maintenant = random.Random(7), timezone.now()
    debut = maintenant - timedelta(days=int(mois * 30.4))
    for login, prenom, nom, role in EQUIPE:
        User.objects.create_user(login, f'{login}@example.com', mot_de_passe, first_name=prenom, last_name=nom, role=Role.objects.get_or_create(name=role)[0], is_verified=True)
    usagers = list(User.objects.filter(role__name=Role.USER).order_by('pk'))
    techs = {u.username: u for u in User.objects.filter(role__name__in=[Role.TECHNICIAN, Role.HEAD_TECHNICIAN])}

    parc = []
    for categorie, (modeles, poids, pannes) in PARC.items():
        cat = Category.objects.get_or_create(name=categorie)[0]
        for nom, serie, quantite in modeles:
            for i in range(quantite):
                qui = r.choice(usagers) if r.random() < .78 else None
                d = Device.objects.create(name=nom, serial_number=f'{serie}-{1200 + i * 7:04d}', category=cat, assigned_to=qui, status='ASSIGNED' if qui else 'AVAILABLE')
                achat = debut - timedelta(days=r.randint(5, 400))
                Device.objects.filter(pk=d.pk).update(created_at=achat)
                DeviceHistory.objects.filter(device=d).update(timestamp=achat)
                # quelques appareils tombent en panne bien plus souvent que les autres
                parc.append((d, pannes, poids * r.choice([.35, .6, 1, 1, 1.4, 3.6])))

    # des mois calmes, des mois chargés, et quelques pannes toutes récentes
    rythme = [r.choice([.45, .7, .9, 1.1, 1.5, 1.9]) for _ in range(mois)]
    dates = sorted(debut + (maintenant - debut) * ((m + r.random()) / mois) for m in r.choices(range(mois), rythme, k=nombre - 8))
    dates += [maintenant - timedelta(days=5 - i * .6) for i in range(8)]
    for jour in dates:
        d, pannes, _ = r.choices(parc, [p[2] for p in parc])[0]
        jour = jour.replace(hour=r.randint(8, 17), minute=r.randint(0, 59))
        jour -= timedelta(days={5: 1, 6: 2}.get(jour.weekday(), 0))
        if jour > maintenant or d.tickets.filter(is_resolved=False).exists():
            continue
        texte, action, prix = r.choice(pannes)
        priorite = r.choices(['HIGH', 'MEDIUM', 'LOW'], [22, 48, 30])[0]
        duree = r.lognormvariate({'HIGH': .1, 'MEDIUM': 1.05, 'LOW': 1.75}[priorite], .55)
        fin = jour + timedelta(days=duree)
        tech = techs[r.choices(['kossi', 'mawuli', 'edem', 'ama'], [38, 30, 22, 10])[0]]
        t = Ticket.objects.create(device=d, reported_by=d.assigned_to or r.choice(usagers), assigned_to=tech if fin < maintenant or r.random() < .7 else None, description=texte, priority=priorite, is_resolved=fin < maintenant)
        Ticket.objects.filter(pk=t.pk).update(created_at=jour)
        if fin < maintenant:
            m = MaintenanceReport.objects.create(ticket=t, technician=tech, action_taken=action, cost=round(prix * r.uniform(.7, 1.35) / 500) * 500)
            MaintenanceReport.objects.filter(pk=m.pk).update(repair_date=fin)
        else:
            d.status = 'MAINTENANCE'
            d.save()
    for d in Device.objects.filter(status='AVAILABLE', created_at__lt=debut - timedelta(days=330))[:2]:
        d.status = 'BROKEN'
        d.save()
