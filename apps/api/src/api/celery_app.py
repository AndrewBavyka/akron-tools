"""Инстанс Celery. Тяжёлые операции выполняются воркерами, не в HTTP-запросе."""

from celery import Celery

from .config import settings

celery_app = Celery(
    "browserytools",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
    include=["api.tasks._demo", "api.tasks.error_handler", "api.tasks.documents.base"],
)

celery_app.conf.task_track_started = True
celery_app.conf.task_acks_late = True
