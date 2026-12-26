"""Remplit une base vide avec un parc fictif : python manage.py demo"""
import os
import secrets
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from core_app.demo_data import remplir
from core_app.models import Category, Device, MaintenanceReport, Role, Ticket, TicketChat, User

PERSONNES = [
    ('admin', 'Dominique', 'Koto', Role.ADMIN), ('ama', 'Ama', 'Lawson', Role.HEAD_TECHNICIAN), ('kossi', 'Kossi', 'Mensah', Role.TECHNICIAN),
    ('afi', 'Afi', 'Amouzou', Role.USER), ('yao', 'Yao', 'Agbeko', Role.USER), ('essi', 'Essi', 'Dossou', Role.USER),
]
APPAREILS = {
    'Ordinateurs portables': [('Dell Latitude 5440', 'DL-5440-0217', 'afi'), ('Dell Latitude 5440', 'DL-5440-0218', 'yao'), ('HP EliteBook 840', 'HP-840-1102', 'essi'), ('HP EliteBook 840', 'HP-840-1103', None), ('Lenovo ThinkPad T14', 'LN-T14-0451', 'ama'), ('Lenovo ThinkPad T14', 'LN-T14-0452', None)],
    'Écrans': [('Dell P2422H', 'DP-2422-0031', 'afi'), ('Dell P2422H', 'DP-2422-0032', 'yao'), ('LG 27UP600', 'LG-27UP-0007', None), ('LG 27UP600', 'LG-27UP-0008', None)],
    'Imprimantes': [('HP LaserJet M404', 'HP-M404-0012', 'essi'), ('Epson EcoTank L3250', 'EP-3250-0005', None)],
    'Réseau': [('Switch Cisco CBS250', 'CS-250-0002', 'kossi'), ('Routeur MikroTik hAP', 'MK-HAP-0004', None)],
}


class Command(BaseCommand):
    help = 'Crée des comptes, des appareils et des tickets fictifs.'

    @transaction.atomic
    def handle(self, *args, **options):
        if User.objects.exists():
            raise CommandError('La base contient déjà des comptes : rien n\'a été modifié.')
        settings.EMAIL_BACKEND = 'django.core.mail.backends.dummy.EmailBackend'  # aucun e-mail pour des personnes fictives
        mot_de_passe = os.getenv('DEMO_PASSWORD') or secrets.token_urlsafe(9)
        gens = {}
        for login, prenom, nom, role in PERSONNES:
            gens[login] = User.objects.create_user(
                login, f'{login}@example.com', mot_de_passe, first_name=prenom, last_name=nom,
                role=Role.objects.get_or_create(name=role)[0], is_verified=True)
        parc = {}
        for categorie, appareils in APPAREILS.items():
            cat = Category.objects.create(name=categorie)
            for nom, serie, login in appareils:
                parc[serie] = Device.objects.create(name=nom, serial_number=serie, category=cat, assigned_to=gens.get(login), status='ASSIGNED' if login else 'AVAILABLE')
        parc['EP-3250-0005'].status = 'BROKEN'
        parc['EP-3250-0005'].save()

        def panne(serie, auteur, texte, priorite, jours, tech=None, rapport=None, cout=0):
            t = Ticket.objects.create(device=parc[serie], reported_by=gens[auteur], assigned_to=gens.get(tech), description=texte, priority=priorite, is_resolved=bool(rapport))
            Ticket.objects.filter(pk=t.pk).update(created_at=timezone.now() - timedelta(days=jours))
            if rapport:
                m = MaintenanceReport.objects.create(ticket=t, technician=gens[tech], action_taken=rapport, cost=cout)
                MaintenanceReport.objects.filter(pk=m.pk).update(repair_date=timezone.now() - timedelta(days=jours - 2))
            else:
                t.device.status = 'MAINTENANCE'
                t.device.save()
            return t

        panne('DL-5440-0217', 'afi', "La batterie se vide en moins d'une heure.", 'MEDIUM', 24, 'kossi', 'Batterie remplacée, autonomie testée.', 25000)
        panne('HP-M404-0012', 'essi', 'Bourrage papier à chaque impression.', 'LOW', 12, 'kossi', "Rouleau d'entraînement nettoyé.", 0)
        panne('DP-2422-0032', 'yao', "L'écran clignote dès qu'il chauffe.", 'MEDIUM', 2, 'kossi')
        t = panne('DL-5440-0218', 'yao', "L'ordinateur ne démarre plus, écran noir.", 'HIGH', 0)
        TicketChat.objects.create(ticket=t, sender=gens['yao'], message="Bonjour, il s'est éteint d'un coup ce matin.")
        TicketChat.objects.create(ticket=t, sender=gens['ama'], message='Bonjour Yao, un technicien passe le récupérer.')
        remplir(mot_de_passe)
        self.stdout.write(self.style.SUCCESS(f'Parc fictif créé. Comptes : {", ".join(gens)}. Mot de passe : {mot_de_passe if not os.getenv("DEMO_PASSWORD") else "celui de DEMO_PASSWORD"}'))
