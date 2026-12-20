"""Poll durable PDF and index operations while holding the single-worker lock."""

import logging
from threading import Event

from .application.service import LearningService
from .domain.operations import Busy

LOG = logging.getLogger("elakar.ai")


def run_worker(service: LearningService, *, stop: Event | None = None, interval: float = 3) -> None:
    stop = stop or Event()
    while not stop.is_set():
        try:
            with service.operations.worker_session() as heartbeat:
                while not stop.is_set():
                    heartbeat()
                    try:
                        if service.process_next():
                            continue
                    except Busy:
                        # Provider or quota waits are persisted by the processor.
                        pass
                    stop.wait(interval)
        except Exception as error:
            LOG.warning("AI worker will retry (%s)", type(error).__name__)
            stop.wait(interval)
