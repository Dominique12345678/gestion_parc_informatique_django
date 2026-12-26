from django.test import TestCase
from .models import Category, User, Role, Device

class GParcLogicTest(TestCase):
    def setUp(self):
        self.role_admin, _ = Role.objects.get_or_create(name=Role.ADMIN)
        self.role_user, _ = Role.objects.get_or_create(name=Role.USER)
        
        self.admin = User.objects.create_user(
            username='admin_test', 
            email='admin@test.com', 
            password='pass',
            role=self.role_admin
        )
        
        self.user = User.objects.create_user(
            username='user_test', 
            email='user@test.com', 
            password='pass',
            role=self.role_user
        )

    def test_role_verification(self):
        """Vérifie que les méthodes de rôle fonctionnent"""
        self.assertTrue(self.admin.is_admin())
        self.assertFalse(self.user.is_admin())

    def test_auto_history_signal(self):
        """Vérifie que le signal d'historique s'exécute lors d'une modification"""
        device = Device.objects.create(
            name="PC-001",
            serial_number="SN123",
            category=Category.objects.create(name='Ordinateurs'),
            status='AVAILABLE'
        )
        # L'historique devrait avoir 1 entrée (création)
        from .models import DeviceHistory
        self.assertEqual(DeviceHistory.objects.filter(device=device).count(), 1)
        
        # Modification du statut
        device.status = 'MAINTENANCE'
        device.save()
        
        # Devrait avoir 2 entrées
        self.assertEqual(DeviceHistory.objects.filter(device=device).count(), 2)


class TableauDeBordTest(TestCase):
    def test_indicateurs(self):
        """Les chiffres du tableau de bord correspondent aux tickets et aux rapports."""
        from datetime import timedelta
        from django.utils import timezone
        from . import stats
        from .models import MaintenanceReport, Ticket

        role = Role.objects.get_or_create(name=Role.TECHNICIAN)[0]
        tech = User.objects.create_user(username='tech_test', password='pass', role=role, is_verified=True)
        cat, autre = Category.objects.create(name='Portables'), Category.objects.create(name='Écrans')
        pc = Device.objects.create(name='PC', serial_number='S1', category=cat, status='ASSIGNED')
        Device.objects.create(name='Écran', serial_number='S2', category=autre, status='BROKEN')
        maintenant = timezone.now()
        for age, duree, cout in [(20, 2, 1000), (10, 4, 3000)]:
            t = Ticket.objects.create(device=pc, reported_by=tech, description='x', is_resolved=True)
            Ticket.objects.filter(pk=t.pk).update(created_at=maintenant - timedelta(days=age))
            r = MaintenanceReport.objects.create(ticket=t, technician=tech, action_taken='y', cost=cout)
            MaintenanceReport.objects.filter(pk=r.pk).update(repair_date=maintenant - timedelta(days=age - duree))
        Ticket.objects.create(device=pc, reported_by=tech, description='z', priority='HIGH')

        for periode in stats.PERIODES:
            d = stats.tableau(periode)
            self.assertEqual((d['total'], d['disponibilite'], d['en_cours'], d['urgentes'], d['sans_technicien']), (2, 50, 1, 1, 1))
            self.assertEqual((d['signalees'], d['resolues'], d['cout']), (3, 2, 4000))
            self.assertAlmostEqual(d['delai'], 3, places=1)
            self.assertEqual(d['graphes']['ouvertes'][-1], 1)
            self.assertIsNone(d['cout_ecart'])
        self.assertEqual(stats.tableau('12', autre.pk)['signalees'], 0)

    def test_page_sans_donnees_et_filtres_invalides(self):
        role = Role.objects.get_or_create(name=Role.ADMIN)[0]
        self.client.force_login(User.objects.create_user(username='chef', password='pass', role=role), backend='django.contrib.auth.backends.ModelBackend')
        for suite in ('', '?periode=3', '?periode=abc&categorie=xyz', '?categorie=999'):
            self.assertEqual(self.client.get('/admin-panel/' + suite).status_code, 200)
