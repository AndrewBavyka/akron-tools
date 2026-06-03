import uuid

import factory

from api.db.models import User


class UserFactory(factory.Factory):
    """Строит экземпляры User (не персистит). Для unit-тестов."""

    class Meta:
        model = User

    id = factory.LazyFunction(uuid.uuid4)
    email = factory.Faker("email")
    name = factory.Faker("name")
    department = factory.Iterator(["IT", "HR", "Finance"])
