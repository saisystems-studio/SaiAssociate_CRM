
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import AuthenticationFailed

from .models import Login


class LoginJWTAuthentication(JWTAuthentication):

    def get_user(self, validated_token):
        login_id = validated_token.get("login_id")

        if not login_id:
            raise AuthenticationFailed("Token does not contain login ID.")

        try:
            employee = Login.objects.get(
                id=login_id,
                is_active=True
            )
        except Login.DoesNotExist:
            raise AuthenticationFailed(
                "Employee not found or inactive."
            )

        return employee
