from typing import Annotated

from fastapi import APIRouter, Depends

from ...db.models import User
from ...deps import get_current_user
from ...schemas.common import UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/me", response_model=UserResponse)
async def me(current_user: Annotated[User, Depends(get_current_user)]) -> UserResponse:
    return UserResponse.model_validate(current_user)
