from django import forms
from .models import Device, Ticket, MaintenanceReport, User, Category

class CategoryForm(forms.ModelForm):
    class Meta:
        model = Category
        fields = ['name']
        labels = {'name': 'Nom de la catégorie'}
        widgets = {
            'name': forms.TextInput(attrs={'placeholder': 'Nom de la catégorie (ex: Ordinateur Portable)'}),
        }

class TicketAssignmentForm(forms.ModelForm):
    class Meta:
        model = Ticket
        fields = ['assigned_to']
        labels = {'assigned_to': 'Technicien'}
        widgets = {
            'assigned_to': forms.Select(),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # On ne peut assigner qu'à des techniciens ou au technicien principal
        from .models import Role
        self.fields['assigned_to'].queryset = User.objects.filter(role__name__in=[Role.TECHNICIAN, Role.HEAD_TECHNICIAN])

class DeviceForm(forms.ModelForm):
    class Meta:
        model = Device
        fields = ['name', 'serial_number', 'category', 'image']
        labels = {'category': 'Catégorie', 'image': 'Photo (facultatif)'}
        widgets = {
            'name': forms.TextInput(attrs={'placeholder': 'Marque et Modèle'}),
            'serial_number': forms.TextInput(attrs={'placeholder': 'Numéro de série unique'}),
            'category': forms.Select(),
            'image': forms.FileInput(),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['category'].queryset = Category.objects.filter(is_deleted=False)


class DeviceAssignmentForm(forms.ModelForm):
    class Meta:
        model = Device
        fields = ['assigned_to', 'status']
        labels = {'assigned_to': 'Utilisateur', 'status': 'État'}
        widgets = {
            'status': forms.Select(),
            'assigned_to': forms.Select(),
        }

class TicketForm(forms.ModelForm):
    class Meta:
        model = Ticket
        fields = ['device', 'description', 'priority']
        labels = {'device': 'Appareil', 'priority': 'Priorité'}
        widgets = {
            'device': forms.Select(),
            'description': forms.Textarea(attrs={'rows': 4}),
            'priority': forms.Select(),
        }

    def __init__(self, *args, **kwargs):
        user = kwargs.pop('user', None)
        super().__init__(*args, **kwargs)
        if user:
            # L'utilisateur ne peut signaler une panne que sur les équipements qui lui sont attribués
            self.fields['device'].queryset = Device.objects.filter(assigned_to=user)

class MaintenanceReportForm(forms.ModelForm):
    class Meta:
        model = MaintenanceReport
        fields = ['action_taken', 'cost']
        labels = {'cost': 'Coût (FCFA)'}
        widgets = {
            'action_taken': forms.Textarea(attrs={'required': 'required', 'placeholder': 'Décrivez précisément les actions effectuées...'}),
            'cost': forms.NumberInput(attrs={'step': '0.01', 'placeholder': 'Coût éventuel (CFA)'}),
        }

class UserRoleForm(forms.ModelForm):
    class Meta:
        model = User
        fields = ['role']
        widgets = {
            'role': forms.Select(),
        }

class ProfileForm(forms.ModelForm):
    class Meta:
        model = User
        fields = ['username', 'first_name', 'last_name', 'phone']
        labels = {'phone': 'Téléphone'}
        widgets = {
            'username': forms.TextInput(),
            'first_name': forms.TextInput(),
            'last_name': forms.TextInput(),
            'phone': forms.TextInput(),
        }

