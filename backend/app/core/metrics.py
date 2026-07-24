from collections import defaultdict
from threading import Lock
from time import perf_counter


class MetricsRegistry:
    def __init__(self) -> None:
        self._lock = Lock()
        self._request_count = defaultdict(int)
        self._request_duration = defaultdict(float)

    def start_timer(self) -> float:
        return perf_counter()

    def record(self, method: str, path: str, status_code: int, started_at: float) -> None:
        duration_seconds = perf_counter() - started_at
        key = (method, path, str(status_code))
        duration_key = (method, path)
        with self._lock:
            self._request_count[key] += 1
            self._request_duration[duration_key] += duration_seconds

    def render_prometheus(self) -> str:
        lines = [
            "# HELP aocc_http_requests_total Total HTTP requests.",
            "# TYPE aocc_http_requests_total counter",
        ]
        with self._lock:
            for (method, path, status_code), count in sorted(self._request_count.items()):
                lines.append(
                    'aocc_http_requests_total{method="%s",path="%s",status="%s"} %s'
                    % (method, path, status_code, count)
                )

            lines.extend(
                [
                    "# HELP aocc_http_request_duration_seconds_total Total request duration in seconds.",
                    "# TYPE aocc_http_request_duration_seconds_total counter",
                ]
            )
            for (method, path), duration in sorted(self._request_duration.items()):
                lines.append(
                    'aocc_http_request_duration_seconds_total{method="%s",path="%s"} %.6f'
                    % (method, path, duration)
                )

        return "\n".join(lines) + "\n"
