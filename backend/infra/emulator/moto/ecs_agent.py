"""Runs the tasks of the ECS of the Moto server as containers of the engine of the host, the ECS data plane.

Moto 5.2 records ECS services and tasks but runs nothing. In the full profile, where the Moto container mounts the
socket of the engine, an agent inside Moto reconciles every few seconds what ECS holds with the containers of the
engine, as the ECS agent and the Fargate data plane do:

- each active service keeps as many containers as it asks for, from its current task definition, and a service
  replaced by a newer task definition, scaled down or deleted loses the containers it no longer needs;
- each task started with RunTask runs once, and when its container exits the task stops with that exit code;
- a service reports as running the containers that run, and a task changes status only when its container does.

Each container runs the essential container of its task definition: the image pulled from the ECR of the emulator, its
command, entry point, variables and secrets, the latter read from the Secrets Manager or Parameter Store of its
account; on the emulator network, with the AWS endpoint of the emulator and the credentials of a session of the task
role, assumed in the STS of the emulator as ECS assumes it (test credentials of its account when the task definition
names no role), and with the CA of the emulator where the task points Node at its trust bundle and in the system trust
bundle, beside the public roots, as the endpoints of AWS are trusted on Fargate. Its memory is limited
to that of the task definition when the engine can limit memory. A service container is registered in the target
groups of the load balancers and of the VPC Lattice configurations of its service, at the port of its port mapping.
The output of a container whose definition logs with the awslogs driver goes to its CloudWatch Logs group, in the
stream `<prefix>/<container name>/<task id>`, every round while it runs and once more when it exits.
"""

import datetime
import http.client
import json
import os
import re
import socket
import sys
import threading
import time
import urllib.parse


class EngineSocket(http.client.HTTPConnection):
    """An HTTP connection to the API of the engine over its unix socket."""

    def __init__(self, path):
        """Takes the path of the socket."""
        super().__init__("localhost")
        self.path_to_socket = path

    def connect(self):
        """Connects to the socket instead of a TCP host."""
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.connect(self.path_to_socket)


class Engine:
    """Lists, creates, starts, inspects and removes containers, and pulls images, through the engine API."""

    VERSION = "/v1.41"
    LIBPOD_VERSION = "/v4.0.0"

    def __init__(self, path):
        """Takes the path of the socket of the engine."""
        self.path = path
        self.podman = None

    def call(self, method, path, body=None, version=VERSION):
        """Sends one request to the engine and returns its status and decoded body, or its text when not JSON."""
        connection = EngineSocket(self.path)
        try:
            payload = json.dumps(body).encode("utf-8") if body is not None else None
            headers = {"Content-Type": "application/json"} if payload is not None else {}
            connection.request(method, f"{version}{path}", body=payload, headers=headers)
            response = connection.getresponse()
            data = response.read()
            try:
                return response.status, json.loads(data) if data else None
            except json.JSONDecodeError:
                return response.status, data.decode("utf-8", "replace")
        finally:
            connection.close()

    def is_podman(self):
        """Tells whether the engine is Podman, whose service does not read the registries the user trusts."""
        if self.podman is None:
            self.podman = self.call("GET", "/libpod/_ping", version=self.LIBPOD_VERSION)[0] == 200
        return self.podman

    @staticmethod
    def errors(answer):
        """Returns the errors of a pull answer, one JSON object or a stream of them."""
        if isinstance(answer, dict):
            return [answer["error"]] if answer.get("error") else []
        found = []
        for line in str(answer or "").splitlines():
            try:
                item = json.loads(line)
            except json.JSONDecodeError:
                continue
            if isinstance(item, dict) and item.get("error"):
                found.append(item["error"])
        return found

    def containers(self, label):
        """Returns every container, running or not, that carries a label."""
        filters = urllib.parse.quote(json.dumps({"label": [label]}))
        return self.call("GET", f"/containers/json?all=true&filters={filters}")[1] or []

    def pull(self, image):
        """Pulls an image by its reference, pinned by digest or tag, over plain HTTP from the ECR of the emulator."""
        reference = urllib.parse.quote(image, safe="")
        if self.is_podman():
            status, answer = self.call(
                "POST",
                f"/libpod/images/pull?reference={reference}&tlsVerify=false&policy=missing",
                version=self.LIBPOD_VERSION,
            )
        else:
            status, answer = self.call("POST", f"/images/create?fromImage={reference}")
        if status >= 400 or self.errors(answer):
            raise RuntimeError(f"the engine did not pull {image}: {answer}")

    def run(self, name, spec):
        """Creates and starts a container and returns its id."""
        status, answer = self.call("POST", f"/containers/create?name={urllib.parse.quote(name)}", spec)
        if status >= 400:
            raise RuntimeError(f"the engine did not create {name}: {answer}")
        container = answer["Id"]
        status, answer = self.call("POST", f"/containers/{container}/start")
        if status >= 400:
            raise RuntimeError(f"the engine did not start {name}: {answer}")
        return container

    def inspect(self, container):
        """Returns the state of a container, or None when it is gone."""
        status, answer = self.call("GET", f"/containers/{container}/json")
        return answer if status == 200 else None

    def address(self, container, network):
        """Returns the address of a container on a network, or None."""
        state = self.inspect(container) or {}
        return ((state.get("NetworkSettings") or {}).get("Networks") or {}).get(network, {}).get("IPAddress") or None

    def remove(self, container):
        """Stops and removes a container."""
        self.call("DELETE", f"/containers/{container}?force=true")

    def logs(self, container, since):
        """Returns the raw output of a container since a Unix time in seconds, each line with its timestamp."""
        connection = EngineSocket(self.path)
        try:
            connection.request(
                "GET", f"{self.VERSION}/containers/{container}/logs?stdout=1&stderr=1&timestamps=1&since={since}"
            )
            response = connection.getresponse()
            data = response.read()
            if response.status >= 400:
                raise RuntimeError(f"the engine did not return the logs of {container}: {response.status}")
            return data
        finally:
            connection.close()


class ContainerLogs:
    """Sends the output of containers to CloudWatch Logs as the awslogs log driver does."""

    DRIVER = "awslogs"
    BATCH = 1000

    def __init__(self, engine, secrets):
        """Takes the engine and the secrets reader, whose clients reach the CloudWatch Logs of each account."""
        self.engine = engine
        self.secrets = secrets
        self.shipped = {}
        self.streams = set()

    @staticmethod
    def options(container):
        """Returns the awslogs options of a container definition, or None when it logs otherwise."""
        configuration = container.get("logConfiguration") or {}
        if configuration.get("logDriver") != ContainerLogs.DRIVER:
            return None
        return configuration.get("options") or {}

    @staticmethod
    def stream(options, name, task_id):
        """Returns the stream of a container of a task: `<prefix>/<container name>/<task id>`, or the task id."""
        prefix = options.get("awslogs-stream-prefix")
        return f"{prefix}/{name}/{task_id}" if prefix else task_id

    @staticmethod
    def lines(data):
        """Returns the lines of the output of a container: the frames of a multiplexed stream, or plain text."""
        if len(data) >= 8 and data[0] in (0, 1, 2) and data[1:4] == b"\x00\x00\x00":
            text, offset = b"", 0
            while offset + 8 <= len(data):
                size = int.from_bytes(data[offset + 4 : offset + 8], "big")
                text += data[offset + 8 : offset + 8 + size]
                offset += 8 + size
            data = text
        return [line for line in data.decode("utf-8", "replace").splitlines() if line]

    STAMP = re.compile(r"^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)$")

    @staticmethod
    def event(line):
        """Returns the timestamp in nanoseconds and the message of a line `<RFC 3339 time> <message>`, as Docker
        (`...Z`, nanoseconds) and Podman (with its offset) print it, or None."""
        stamp, _, message = line.partition(" ")
        match = ContainerLogs.STAMP.match(stamp)
        if match is None:
            return None
        whole, fraction, zone = match.groups()
        moment = datetime.datetime.fromisoformat(whole + ("+00:00" if zone == "Z" else zone))
        nanoseconds = int(((fraction or "") + "000000000")[:9])
        return int(moment.timestamp()) * 1_000_000_000 + nanoseconds, message

    def ship(self, container, definition, account, region, task_id):
        """Sends the output a container wrote since the last call to the stream of its task, when its definition logs
        with awslogs, and logs a failure without raising."""
        item = next((entry for entry in definition.container_definitions if entry.get("essential", True)), None)
        options = self.options(item or {})
        if options is None or not options.get("awslogs-group"):
            return
        try:
            last, seen = self.shipped.get(container, (0, 0))
            events, skipped = [], 0
            for line in self.lines(self.engine.logs(container, last // 1_000_000_000)):
                parsed = self.event(line)
                if parsed is None or parsed[0] < last:
                    continue
                if parsed[0] == last and skipped < seen:
                    skipped += 1
                    continue
                events.append(parsed)
            if not events:
                return
            client = self.secrets.client("logs", account, options.get("awslogs-region") or region)
            group = options["awslogs-group"]
            stream = self.stream(options, item.get("name", "app"), task_id)
            if (account, group, stream) not in self.streams:
                try:
                    client.create_log_stream(logGroupName=group, logStreamName=stream)
                except client.exceptions.ResourceAlreadyExistsException:
                    pass
                self.streams.add((account, group, stream))
            for start in range(0, len(events), self.BATCH):
                batch = events[start : start + self.BATCH]
                client.put_log_events(
                    logGroupName=group,
                    logStreamName=stream,
                    logEvents=[
                        {"timestamp": stamp // 1_000_000, "message": message} for stamp, message in batch
                    ],
                )
            newest = events[-1][0]
            same = sum(1 for stamp, _ in events if stamp == newest)
            self.shipped[container] = (newest, same + (seen if newest == last else 0))
        except Exception as error:
            print(f"ecs agent: logs of {container}: {error}", flush=True)

    def forget(self, container):
        """Forgets a removed container."""
        self.shipped.pop(container, None)


class TaskSecrets:
    """Reads the secrets of a container definition from the Secrets Manager or Parameter Store of its account."""

    CREDENTIAL = "test"
    SESSION_SECONDS = 43200

    def __init__(self, endpoint, client_factory):
        """Takes the AWS endpoint of the emulator and a function that creates a boto3 client."""
        self.endpoint = endpoint
        self.client_factory = client_factory

    def client(self, service, account, region):
        """Returns a client of the emulator in an account and region."""
        return self.client_factory(
            service,
            endpoint_url=self.endpoint,
            region_name=region,
            aws_access_key_id=account,
            aws_secret_access_key=self.CREDENTIAL,
        )

    def value(self, value_from):
        """Returns the value a secret of a container definition names, by its ARN with an optional JSON key."""
        parts = value_from.split(":")
        region, account = parts[3], parts[4]
        if parts[2] == "ssm":
            name = value_from.split(":parameter", 1)[1]
            return self.client("ssm", account, region).get_parameter(Name=name, WithDecryption=True)["Parameter"]["Value"]
        arn = ":".join(parts[:7])
        key, stage, version = (parts[7:] + ["", "", ""])[:3]
        arguments = {"SecretId": arn}
        if stage:
            arguments["VersionStage"] = stage
        if version:
            arguments["VersionId"] = version
        secret = self.client("secretsmanager", account, region).get_secret_value(**arguments)["SecretString"]
        return json.loads(secret)[key] if key else secret

    def role(self, role_arn, region, session_name):
        """Returns the credentials of a session of a role, assumed in the STS of its account as ECS assumes a task
        role, as the variables of the AWS SDKs."""
        account = role_arn.split(":")[4]
        credentials = self.client("sts", account, region).assume_role(
            RoleArn=role_arn, RoleSessionName=session_name, DurationSeconds=self.SESSION_SECONDS
        )["Credentials"]
        return {
            "AWS_ACCESS_KEY_ID": credentials["AccessKeyId"],
            "AWS_SECRET_ACCESS_KEY": credentials["SecretAccessKey"],
            "AWS_SESSION_TOKEN": credentials["SessionToken"],
        }


class LoadBalancerTargets:
    """Registers the address of each service container in the target groups of its service, as ECS registers tasks."""

    def __init__(self, backends):
        """Takes the Moto ELBv2 backends, by account and region."""
        self.backends = backends
        self.registered = {}

    def register(self, container, account, region, address, load_balancers):
        """Registers a container at an address in the target group of each load balancer of its service, once."""
        wanted = [
            (item["targetGroupArn"], int(item["containerPort"]))
            for item in load_balancers or []
            if item.get("targetGroupArn") and item.get("containerPort")
        ]
        known = self.registered.get(container)
        if known is not None and known["targets"] == wanted and known["address"] == address:
            return
        self.release(container)
        backend = self.backends[account][region]
        for arn, port in wanted:
            backend.register_targets(arn, [{"Id": address, "Port": port}])
        self.registered[container] = {"backend": backend, "address": address, "targets": wanted}

    def healthy(self, container):
        """Tells whether a registered container is healthy in every target group of its service, as the health checks
        of the load balancers see it; a container no group holds, or without the checks, counts as healthy."""
        known = self.registered.get(container)
        checker = self.checker()
        if known is None or checker is None:
            return True
        for arn, port in known["targets"]:
            group = known["backend"].target_groups.get(arn)
            if group is not None and checker.checked(group) and not checker.healthy(group, known["address"], port):
                return False
        return True

    @staticmethod
    def checker():
        """Returns the health checker of the load balancer data plane, or None when it does not run."""
        from dataplane.target_health import TargetHealth

        return TargetHealth.shared

    def release(self, container):
        """Deregisters a container from every target group it was registered in."""
        known = self.registered.pop(container, None)
        if known is None:
            return
        for arn, port in known["targets"]:
            try:
                known["backend"].deregister_targets(arn, [{"Id": known["address"], "Port": port}])
            except Exception:
                pass


class LatticeTargets:
    """Registers the address of each service container in the VPC Lattice target groups of its service, as ECS does
    for a service with VPC Lattice configurations."""

    TARGETS = "_targets"

    def __init__(self, backends):
        """Takes the Moto VPC Lattice backends, by account and region."""
        self.backends = backends
        self.registered = {}

    @staticmethod
    def ports(definition):
        """Returns the container port of each named port mapping of the essential container of a task definition."""
        containers = definition.container_definitions
        container = next((item for item in containers if item.get("essential", True)), containers[0])
        return {
            item["name"]: int(item["containerPort"])
            for item in container.get("portMappings") or []
            if item.get("name") and item.get("containerPort")
        }

    def group(self, backend, arn):
        """Returns the target group of an ARN or id, or None."""
        return next(
            (group for group in list(backend.target_groups.values()) if arn in (group.arn, group.id)),
            None,
        )

    def register(self, container, account, region, address, configurations, definition):
        """Registers a container at an address in the target group of each VPC Lattice configuration, once."""
        ports = self.ports(definition)
        wanted = [
            (item["targetGroupArn"], ports[item["portName"]])
            for item in configurations or []
            if item.get("targetGroupArn") and item.get("portName") in ports
        ]
        known = self.registered.get(container)
        if known is not None and known["targets"] == wanted and known["address"] == address:
            return
        self.release(container)
        backend = self.backends[account][region]
        for arn, port in wanted:
            group = self.group(backend, arn)
            if group is None:
                continue
            targets = getattr(group, self.TARGETS, {})
            targets[(address, port)] = {"id": address, "port": port}
            setattr(group, self.TARGETS, targets)
        self.registered[container] = {"backend": backend, "address": address, "targets": wanted}

    def release(self, container):
        """Deregisters a container from every target group it was registered in."""
        known = self.registered.pop(container, None)
        if known is None:
            return
        for arn, port in known["targets"]:
            group = self.group(known["backend"], arn)
            if group is not None:
                getattr(group, self.TARGETS, {}).pop((known["address"], port), None)


class EcsAgent:
    """Reconciles the services and tasks of the Moto ECS with the containers of the engine."""

    PREFIX = "nt-emulator-ecs"
    LABEL = "nt-emulator.ecs"
    KIND = "nt-emulator.ecs.kind"
    OWNER = "nt-emulator.ecs.owner"
    DEFINITION = "nt-emulator.ecs.definition"
    TRUST_VARIABLES = ("NODE_EXTRA_CA_CERTS",)
    SYSTEM_TRUST = "/etc/ssl/certs/ca-certificates.crt"
    INTERVAL_SECONDS = 2
    TASK_MODEL = "ecs::task"
    MEBIBYTE = 1024 * 1024

    SESSION = "ecs-task"

    def __init__(self, backends, engine, secrets, settings, targets=None, lattice=None, logs=None):
        """Takes the Moto ECS backends, the engine, the secrets reader, the settings of the emulator, the registries
        of load balancer and VPC Lattice targets and the shipper of container output to CloudWatch Logs."""
        self.logs = logs
        self.backends = backends
        self.engine = engine
        self.secrets = secrets
        self.settings = settings
        self.targets = targets
        self.lattice = lattice

    def every_backend(self):
        """Yields each ECS backend that exists, by account and region."""
        for _, regions in list(self.backends.items()):
            for _, backend in list(regions.items()):
                yield backend

    def definition(self, backend, arn):
        """Returns the task definition of an ARN."""
        return backend.describe_task_definition(arn)

    def spec(self, definition, account, region, labels):
        """Returns the engine specification of the essential container of a task definition."""
        containers = definition.container_definitions
        container = next((item for item in containers if item.get("essential", True)), containers[0])
        environment = {item["name"]: item["value"] for item in container.get("environment") or []}
        for secret in container.get("secrets") or []:
            environment[secret["name"]] = self.secrets.value(secret["valueFrom"])
        environment.update(
            {
                "AWS_ENDPOINT_URL": self.settings["aws_endpoint"],
                "AWS_REGION": region,
                "AWS_DEFAULT_REGION": region,
                **self.credentials(definition, account, region),
            }
        )
        binds = [
            f"{self.settings['ca']}:{environment[name]}:ro"
            for name in self.TRUST_VARIABLES
            if environment.get(name) and self.settings.get("ca")
        ]
        if self.settings.get("trust"):
            binds.append(f"{self.settings['trust']}:{self.SYSTEM_TRUST}:ro")
        host = {"NetworkMode": self.settings["network"], "Binds": binds}
        if self.settings.get("dns"):
            host["Dns"] = [self.settings["dns"]]
        memory = container.get("memory") or definition.memory
        if memory and self.settings.get("limit_memory"):
            host["Memory"] = int(memory) * self.MEBIBYTE
        spec = {
            "Image": container["image"],
            "Env": [f"{name}={value}" for name, value in environment.items()],
            "Labels": {self.LABEL: "true", **labels},
            "HostConfig": host,
        }
        if container.get("command"):
            spec["Cmd"] = container["command"]
        if container.get("entryPoint"):
            spec["Entrypoint"] = container["entryPoint"]
        if container.get("workingDirectory"):
            spec["WorkingDir"] = container["workingDirectory"]
        return spec

    def credentials(self, definition, account, region):
        """Returns the credentials of a container: a session of the task role of its task definition, or test
        credentials of its account when it has none."""
        role = getattr(definition, "task_role_arn", None)
        if role:
            return self.secrets.role(role, region, self.SESSION)
        return {"AWS_ACCESS_KEY_ID": account, "AWS_SECRET_ACCESS_KEY": TaskSecrets.CREDENTIAL}

    def start(self, name, spec):
        """Pulls the image of a specification and runs it under a name."""
        self.engine.pull(spec["Image"])
        return self.engine.run(name, spec)

    def reconcile_services(self, backend, running):
        """Runs the containers each active service asks for, and reports how many of them run."""
        wanted = set()
        for service in list(backend.services.values()):
            if service.status != "ACTIVE":
                continue
            names = [f"{self.PREFIX}-{service.cluster_name}-{service.name}-{index}" for index in range(service.desired_count)]
            wanted.update(names)
            try:
                self.reconcile_service(backend, service, names, running)
            except Exception as error:
                print(f"ecs agent: service {service.arn}: {error}", flush=True)
            finally:
                service._emulator_running = sum(
                    1
                    for item in self.engine.containers(f"{self.OWNER}={service.arn}")
                    if item["State"] == "running" and (self.targets is None or self.targets.healthy(item["Id"]))
                )
        return wanted

    def reconcile_service(self, backend, service, names, running):
        """Runs each container of a service under its name from the current task definition, and removes the others."""
        mine = [item for item in running if item["Labels"].get(self.OWNER) == service.arn]
        for item in mine:
            self.ship(backend, item, item["Labels"].get(self.DEFINITION), item["Id"][:32])
        for item in mine:
            if not any(f"/{name}" in item["Names"] for name in names):
                self.retire(item["Id"])
        for name in names:
            found = [item for item in mine if f"/{name}" in item["Names"]]
            current = next(
                (
                    item
                    for item in found
                    if item["State"] == "running" and item["Labels"].get(self.DEFINITION) == service.task_definition
                ),
                None,
            )
            if current is not None:
                self.register_targets(backend, service, current["Id"])
                continue
            for item in found:
                self.retire(item["Id"])
            container = self.start(
                name,
                self.spec(
                    self.definition(backend, service.task_definition),
                    backend.account_id,
                    backend.region_name,
                    {self.KIND: "service", self.OWNER: service.arn, self.DEFINITION: service.task_definition},
                ),
            )
            self.register_targets(backend, service, container)

    def register_targets(self, backend, service, container):
        """Registers a running service container in the target groups of the load balancers and the VPC Lattice
        configurations of its service."""
        balanced = self.targets is not None and getattr(service, "load_balancers", None)
        configurations = getattr(service, "vpc_lattice_configurations", None)
        latticed = self.lattice is not None and configurations
        if not balanced and not latticed:
            return
        address = self.engine.address(container, self.settings["network"])
        if not address:
            return
        if balanced:
            self.targets.register(container, backend.account_id, backend.region_name, address, service.load_balancers)
        if latticed:
            definition = self.definition(backend, service.task_definition)
            self.lattice.register(
                container, backend.account_id, backend.region_name, address, configurations, definition
            )

    def ship(self, backend, item, definition_arn, task_id):
        """Sends the new output of a container to CloudWatch Logs when the agent ships logs."""
        if self.logs is not None and definition_arn:
            self.logs.ship(
                item["Id"], self.definition(backend, definition_arn), backend.account_id, backend.region_name, task_id
            )

    def retire(self, container):
        """Deregisters a container from its target groups, then stops and removes it."""
        if self.logs is not None:
            self.logs.forget(container)
        if self.targets is not None:
            self.targets.release(container)
        if self.lattice is not None:
            self.lattice.release(container)
        self.engine.remove(container)

    def reconcile_tasks(self, backend, running):
        """Runs each task started with RunTask once and stops the task with the exit code of its container."""
        wanted = set()
        for tasks in list(backend.tasks.values()):
            for task in list(tasks.values()):
                if (task.started_by or "").startswith("ecs-svc") or task.desired_status == "STOPPED":
                    continue
                name = f"{self.PREFIX}-task-{task.id}"
                wanted.add(name)
                try:
                    self.reconcile_task(backend, task, name, running)
                except Exception as error:
                    print(f"ecs agent: task {task.task_arn}: {error}", flush=True)
                    self.stop(task, None, f"CannotStartContainerError: {error}")
        return wanted

    def reconcile_task(self, backend, task, name, running):
        """Starts the container of a task, or stops the task once its container exited."""
        found = next((item for item in running if f"/{name}" in item["Names"]), None)
        if found is None:
            self.start(
                name,
                self.spec(
                    self.definition(backend, task.task_definition_arn),
                    backend.account_id,
                    backend.region_name,
                    {self.KIND: "task", self.OWNER: task.task_arn},
                ),
            )
            return
        state = self.engine.inspect(found["Id"])
        self.ship(backend, found, task.task_definition_arn, task.id)
        if state is not None and state["State"]["Status"] in ("exited", "dead"):
            self.stop(task, state["State"]["ExitCode"], "Essential container in task exited")

    @staticmethod
    def stop(task, exit_code, reason):
        """Stops a Moto task as ECS stops a task whose essential container exited or could not start."""
        task.last_status = "STOPPED"
        task.desired_status = "STOPPED"
        task.stopped_reason = reason
        for container in task.containers:
            container.exitCode = exit_code
            container.last_status = "STOPPED"

    def reconcile(self):
        """Runs one reconciliation of every backend, and removes the containers nothing asks for."""
        running = self.engine.containers(self.LABEL)
        wanted = set()
        for backend in self.every_backend():
            wanted |= self.reconcile_services(backend, running)
            wanted |= self.reconcile_tasks(backend, running)
        for item in running:
            if not any(f"/{name}" in item["Names"] for name in wanted):
                self.retire(item["Id"])

    def loop(self):
        """Reconciles forever, every few seconds, and logs a failed round without stopping."""
        while True:
            try:
                self.reconcile()
            except Exception as error:
                print(f"ecs agent: {error}", flush=True)
            time.sleep(self.INTERVAL_SECONDS)

    @staticmethod
    def install(environ=os.environ):
        """Starts the agent in a thread of the Moto server when the engine socket is mounted, and leaves the status of
        each task to it instead of the clock of Moto, which stops a task a few DescribeTasks after it starts."""
        from data_planes import DataPlanes

        path = environ.get("EMULATOR_ENGINE_SOCKET_PATH", "/var/run/docker.sock")
        if not DataPlanes.in_server() or not os.path.exists(path):
            return
        import boto3
        from moto.ecs.models import ecs_backends
        from moto.elbv2.models import elbv2_backends
        from moto.moto_api import state_manager
        from moto.vpclattice.models import vpclattice_backends

        state_manager.set_transition(EcsAgent.TASK_MODEL, {"progression": "manual", "times": sys.maxsize})

        agent = EcsAgent(
            ecs_backends,
            Engine(path),
            TaskSecrets(environ.get("EMULATOR_AWS_ENDPOINT", "http://aws:4566"), boto3.client),
            {
                "aws_endpoint": environ.get("EMULATOR_TASK_AWS_ENDPOINT", "http://aws:4566"),
                "network": environ.get("EMULATOR_NETWORK", "nt-emulator"),
                "ca": environ.get("EMULATOR_CA_HOST_PATH", ""),
                "trust": environ.get("EMULATOR_TRUST_HOST_PATH", ""),
                "limit_memory": environ.get("EMULATOR_LIMIT_MEMORY", "1") == "1",
                "dns": DataPlanes.address() if DataPlanes.serving(environ) else None,
            },
            LoadBalancerTargets(elbv2_backends),
            LatticeTargets(vpclattice_backends),
        )
        agent.logs = ContainerLogs(agent.engine, agent.secrets)
        threading.Thread(target=agent.loop, name="ecs-agent", daemon=True).start()
