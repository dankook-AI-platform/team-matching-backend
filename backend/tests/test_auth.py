import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

from app.core import auth as auth_module
from app.core.errors import AppError


class _FakeJwks:
    def __init__(self, public_key):
        self._key = public_key

    def get_signing_key_from_jwt(self, _token):
        return type("Key", (), {"key": self._key})()


def _es256_token(private_key, **claims):
    return jwt.encode({"sub": "u1", "aud": "authenticated", **claims}, private_key, algorithm="ES256")


def test_es256_token_is_verified_with_project_public_key(monkeypatch):
    private_key = ec.generate_private_key(ec.SECP256R1())
    monkeypatch.setattr(auth_module, "_jwks_client", lambda: _FakeJwks(private_key.public_key()))
    assert auth_module.verify_token(_es256_token(private_key))["sub"] == "u1"

    other_key = ec.generate_private_key(ec.SECP256R1())
    with pytest.raises(AppError):
        auth_module.verify_token(_es256_token(other_key))


def test_hs256_rejected_when_no_secret(monkeypatch):
    monkeypatch.setattr(auth_module.get_settings(), "supabase_jwt_secret", "")
    token = jwt.encode({"sub": "u1", "aud": "authenticated"}, "anything", algorithm="HS256")
    with pytest.raises(AppError):
        auth_module.verify_token(token)
