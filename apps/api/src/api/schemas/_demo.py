from uuid import UUID

from pydantic import BaseModel


class DemoSubmitResponse(BaseModel):
    job_id: UUID
    status: str
