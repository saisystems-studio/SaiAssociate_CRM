
"""
Django settings for Sai Associate CRM project.
"""

from pathlib import Path
from datetime import timedelta
from os import environ
from django.core.management.utils import get_random_secret_key

BASE_DIR = Path(__file__).resolve().parent.parent


# ==================================================
# SECURITY
# ==================================================

SECRET_KEY = environ.get("CRM_SECRET_KEY") or get_random_secret_key()

DEBUG = True

ALLOWED_HOSTS = ['localhost', '127.0.0.1']


# ==================================================
# INSTALLED APPLICATIONS
# ==================================================

INSTALLED_APPS = [
    # Django applications
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third-party applications
    'rest_framework',
    'corsheaders',
    'rest_framework_simplejwt.token_blacklist',

    # CRM applications
    'accounts',
]


# ==================================================
# MIDDLEWARE
# ==================================================

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',

    # CORS middleware
    'corsheaders.middleware.CorsMiddleware',

    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]


# ==================================================
# CORS CONFIGURATION
# ==================================================

CORS_ALLOWED_ORIGINS = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5174',

]


# ==================================================
# DJANGO REST FRAMEWORK
# ==================================================


REST_FRAMEWORK = {
    'DEFAULT_THROTTLE_RATES': {'registration': '10/hour'},
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'accounts.authentication.LoginJWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'accounts.access.CRMPagePermission',
    ),
}



# ==================================================
# JWT AUTHENTICATION
# ==================================================

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=30),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=1),

    'ROTATE_REFRESH_TOKENS': False,
    'BLACKLIST_AFTER_ROTATION': False,

    'AUTH_HEADER_TYPES': ('Bearer',),
}


# ==================================================
# URL CONFIGURATION
# ==================================================

ROOT_URLCONF = 'config.urls'


# ==================================================
# TEMPLATES
# ==================================================

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]


# ==================================================
# WSGI CONFIGURATION
# ==================================================

WSGI_APPLICATION = 'config.wsgi.application'


# ==================================================
# DATABASE - MICROSOFT SQL SERVER
# ==================================================


DATABASES = {
    'default': {
        'ENGINE': 'mssql',
        'NAME': 'Sai_Associate_CRM',
        'USER': 'crm_app',
        'PASSWORD': 'Sai@2026',
        'HOST': 'localhost',
        'PORT': '1433',
        'OPTIONS': {
            'driver': 'ODBC Driver 18 for SQL Server',
            'extra_params': 'TrustServerCertificate=yes;',
        },
    }
}



# ==================================================
# PASSWORD VALIDATION
# ==================================================

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]


# ==================================================
# INTERNATIONALIZATION
# ==================================================

LANGUAGE_CODE = 'en-us'

TIME_ZONE = 'Asia/Kolkata'

USE_I18N = True

USE_TZ = True


# ==================================================
# STATIC FILES
# ==================================================

STATIC_URL = 'static/'


# ==================================================
# EMAIL CONFIGURATION
# ==================================================

EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'


# ==================================================
# DEFAULT PRIMARY KEY
# ==================================================

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

CRM_TASK_ADMIN_LOGIN_IDS = {
    int(login_id) for login_id in environ.get("CRM_TASK_ADMIN_LOGIN_IDS", "").split(",")
    if login_id.strip()
}

MEDIA_ROOT = BASE_DIR / "local_uploads"
DATA_UPLOAD_MAX_NUMBER_FILES = 11
