"""Checks the health of the targets of the target groups of the Moto server, as an application load balancer does.

Moto 5.2 reports every registered target healthy without checking it. In the full profile each target of an instance
or IP target group is checked as ELB checks it: an HTTP(S) request to the health check path and port of its group,
answered with a code its matcher accepts, every interval of the group (at most a few seconds on the emulator). A newly
registered target stays `initial` until its first check, becomes `healthy` when it passes it, `unhealthy` after the
unhealthy threshold of failed checks in a row, and `healthy` again after the healthy threshold of passed checks in a
row. DescribeTargetHealth answers these states, the load balancers route only to healthy targets while one is, and the
ECS agent counts a service container as running only while it is healthy in the target groups of its service.
"""

import http.client
import ssl
import threading
import time


class HealthMatcher:
    """Tells whether a status code is one the matcher of a target group accepts, `200`, `200,202` or `200-399`."""

    @staticmethod
    def accepts(matcher, status):
        """Tells whether a matcher accepts a status code."""
        codes = ((matcher or {}).get("HttpCode") or "200").replace(" ", "")
        for part in codes.split(","):
            low, _, high = part.partition("-")
            if low and int(low) <= status <= int(high or low):
                return True
        return False


class TargetHealth:
    """Keeps the state of each target of each target group and checks them every few seconds."""

    INITIAL = ("initial", "Elb.RegistrationInProgress", "Target registration is in progress")
    HEALTHY = ("healthy", None, None)
    UNHEALTHY_CODE = ("unhealthy", "Target.ResponseCodeMismatch", "Health checks failed with these codes: [{code}]")
    UNHEALTHY_TIMEOUT = ("unhealthy", "Target.Timeout", "Request timed out")
    MAX_INTERVAL_SECONDS = 5
    TICK_SECONDS = 1
    shared = None

    def __init__(self, backends, clock=time.monotonic):
        """Takes the Moto ELBv2 backends, by account and region, and the clock."""
        self.backends = backends
        self.clock = clock
        self.states = {}
        self.lock = threading.Lock()

    @staticmethod
    def key(group, target):
        """Returns the key of a target of a group."""
        return (group.arn, target["Id"], int(target.get("Port") or group.port or 80))

    def state(self, group, target):
        """Returns the state, reason and description of a registered target."""
        with self.lock:
            known = self.states.get(self.key(group, target))
        if known is None:
            return self.INITIAL
        return known["state"]

    def healthy(self, group, address, port):
        """Tells whether a target is healthy in a group."""
        return self.state(group, {"Id": address, "Port": port})[0] == "healthy"

    @staticmethod
    def checked(group):
        """Tells whether the targets of a group are checked: an enabled HTTP(S) health check of instance or IP
        targets."""
        return (
            getattr(group, "health_check_enabled", True)
            and (getattr(group, "target_type", "ip") or "ip") in ("ip", "instance")
            and (getattr(group, "health_check_protocol", None) or group.protocol or "HTTP").upper() in ("HTTP", "HTTPS")
        )

    def probe(self, group, target):
        """Sends one health check to a target and returns its status code, or None when it does not answer in time."""
        port = group.health_check_port
        port = int(target.get("Port") or group.port) if port in (None, "traffic-port") else int(port)
        timeout = min(int(group.health_check_timeout_seconds or 5), self.MAX_INTERVAL_SECONDS)
        https = (group.health_check_protocol or group.protocol or "HTTP").upper() == "HTTPS"
        if https:
            context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
            context.check_hostname = False
            context.verify_mode = ssl.CERT_NONE
            connection = http.client.HTTPSConnection(target["Id"], port, timeout=timeout, context=context)
        else:
            connection = http.client.HTTPConnection(target["Id"], port, timeout=timeout)
        try:
            connection.request("GET", group.health_check_path or "/", headers={"User-Agent": "ELB-HealthChecker/2.0"})
            return connection.getresponse().status
        except (OSError, http.client.HTTPException):
            return None
        finally:
            connection.close()

    def record(self, group, target, status):
        """Records the result of one check and moves the state of the target by the thresholds of its group."""
        key = self.key(group, target)
        passed = status is not None and HealthMatcher.accepts(getattr(group, "matcher", None), status)
        with self.lock:
            known = self.states.setdefault(key, {"state": self.INITIAL, "passed": 0, "failed": 0, "due": 0})
            known["passed"] = known["passed"] + 1 if passed else 0
            known["failed"] = 0 if passed else known["failed"] + 1
            if passed and (known["state"][0] == "initial" or known["passed"] >= int(group.healthy_threshold_count)):
                known["state"] = self.HEALTHY
            elif not passed and (known["state"][0] == "initial" or known["failed"] >= int(group.unhealthy_threshold_count)):
                known["state"] = (
                    self.UNHEALTHY_TIMEOUT
                    if status is None
                    else (self.UNHEALTHY_CODE[0], self.UNHEALTHY_CODE[1], self.UNHEALTHY_CODE[2].format(code=status))
                )
            interval = min(int(group.health_check_interval_seconds or 30), self.MAX_INTERVAL_SECONDS)
            known["due"] = self.clock() + interval

    def round(self):
        """Checks each target whose check is due, and forgets the targets no group holds any more."""
        current = set()
        for _, regions in list(self.backends.items()):
            for _, backend in list(regions.items()):
                for group in list(backend.target_groups.values()):
                    if not self.checked(group):
                        continue
                    for target in list(group.targets.values()):
                        key = self.key(group, target)
                        current.add(key)
                        with self.lock:
                            due = self.states.get(key, {}).get("due", 0)
                        if due <= self.clock():
                            self.record(group, target, self.probe(group, target))
        with self.lock:
            for key in set(self.states) - current:
                del self.states[key]

    def loop(self):
        """Checks forever, logging a failed round without stopping."""
        while True:
            try:
                self.round()
            except Exception as error:
                print(f"target health: {error}", flush=True)
            time.sleep(self.TICK_SECONDS)

    def install(self):
        """Makes DescribeTargetHealth of Moto answer the checked state of each registered target, and shares this
        checker with the ECS agent and the load balancers."""
        from moto.elbv2.models import FakeHealthStatus, FakeTargetGroup

        checker = self
        original = FakeTargetGroup.health_for

        def health_for(group, target, ec2_backend):
            answer = original(group, target, ec2_backend)
            registered = group.targets.get(target["Id"])
            if answer.status != "healthy" or registered is None or not checker.checked(group):
                return answer
            state, reason, description = checker.state(group, registered)
            return FakeHealthStatus(
                registered["Id"], registered["Port"], group.health_check_port, state, reason, description
            )

        FakeTargetGroup.health_for = health_for
        TargetHealth.shared = self
