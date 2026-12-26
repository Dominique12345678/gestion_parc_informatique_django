import os


def google_login(request):
    """Le bouton Google ne s'affiche que si la connexion Google est configurée."""
    return {'google_ready': bool(os.getenv('GOOGLE_CLIENT_ID'))}
