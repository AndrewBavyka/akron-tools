from api.db.models import User
from tests.factories import UserFactory


def test_user_factory_builds_valid_user() -> None:
    user = UserFactory.build()

    assert isinstance(user, User)
    assert "@" in user.email
    assert user.department in {"IT", "HR", "Finance"}
