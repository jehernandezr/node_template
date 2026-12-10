"""Serves the HTTP APIs of the Moto server, the API Gateway data plane.

Moto 5.2 records HTTP APIs, their stages, routes, authorizers and integrations but serves no request. In the full
profile the DNS of the emulator resolves the endpoint of each HTTP API, `<api id>.execute-api.<region>.amazonaws.com`,
to the Moto container, and the frontend hands this data plane each request to it, which serves it as API Gateway
would:

- the stage is `$default`, or the one the first path segment names, which is then left out of the path;
- the route is the one whose key matches the method and path best: a literal path before a path variable, a path
  variable before a greedy one, a method before ANY, and `$default` when none matches; with none, 404;
- a route with a Lambda REQUEST authorizer answers 401 when an identity source is missing, and otherwise invokes the
  authorizer, at most once per identity values within its result TTL, with the 2.0 payload; a simple response or an
  IAM policy that denies answers 403;
- an HTTP_PROXY integration through a VPC link sends the request to the listener of the internal load balancer it
  names, with the server name of its TLS configuration as Host, as the VPC link does; an AWS_PROXY integration invokes
  its Lambda function with the 2.0 payload and answers what it returns.
"""

import base64
import datetime
import json
import re
import threading
import time
import uuid
import urllib.parse

from dataplane.http import HttpExchange, HttpRequestHead


class RouteKeys:
    """Chooses the route of a request among the route keys of an HTTP API, as API Gateway does."""

    @staticmethod
    def parameters(template, path):
        """Returns the path parameters a route path template takes from a path, or None when it does not match."""
        wanted = [item for item in template.strip("/").split("/") if item != ""]
        given = [urllib.parse.unquote(item) for item in path.strip("/").split("/") if item != ""]
        found = {}
        for index, segment in enumerate(wanted):
            if segment.startswith("{") and segment.endswith("+}"):
                if index != len(wanted) - 1 or len(given) <= index:
                    return None
                found[segment[1:-2]] = "/".join(given[index:])
                return found
            if index >= len(given):
                return None
            if segment.startswith("{") and segment.endswith("}"):
                found[segment[1:-1]] = given[index]
            elif segment != given[index]:
                return None
        return found if len(given) == len(wanted) else None

    @staticmethod
    def rank(template, method):
        """Returns how specific a route is: literal segments first, greedy ones last, a method before ANY."""
        segments = [item for item in template.strip("/").split("/") if item != ""]
        greedy = any(item.endswith("+}") for item in segments)
        literal = sum(1 for item in segments if not item.startswith("{"))
        return (not greedy, literal, len(segments), method != "ANY")

    def choose(self, routes, method, path):
        """Returns the route of a request and its path parameters, or None."""
        best = None
        for route in routes:
            if route.route_key == "$default":
                continue
            verb, _, template = route.route_key.partition(" ")
            if verb not in (method, "ANY"):
                continue
            found = self.parameters(template, path)
            if found is None:
                continue
            rank = self.rank(template, verb)
            if best is None or rank > best[0]:
                best = (rank, route, found)
        if best is not None:
            return best[1], best[2]
        default = next((route for route in routes if route.route_key == "$default"), None)
        return (default, {}) if default is not None else None


class LambdaInvoker:
    """Invokes the Lambda functions of the emulator in the account and region of their ARN."""

    CREDENTIAL = "test"

    def __init__(self, endpoint, client_factory):
        """Takes the AWS endpoint of the emulator and a function that creates a boto3 client."""
        self.endpoint = endpoint
        self.client_factory = client_factory

    @staticmethod
    def function_of(uri):
        """Returns the function ARN of an API Gateway invoke URI, or the URI when it is already a function ARN."""
        if "/functions/" in uri:
            return uri.split("/functions/", 1)[1].rsplit("/invocations", 1)[0]
        return uri

    def invoke(self, uri, event):
        """Invokes the function an invoke URI names with an event and returns its decoded result."""
        function = self.function_of(uri)
        parts = function.split(":")
        client = self.client_factory(
            "lambda",
            endpoint_url=self.endpoint,
            region_name=parts[3],
            aws_access_key_id=parts[4],
            aws_secret_access_key=self.CREDENTIAL,
        )
        answer = client.invoke(FunctionName=function, Payload=json.dumps(event).encode("utf-8"))
        payload = answer["Payload"].read()
        if answer.get("FunctionError"):
            raise RuntimeError(f"{function} failed: {payload[:500]!r}")
        return json.loads(payload) if payload else None


class HttpApiEvents:
    """Builds the 2.0 payloads API Gateway sends to Lambda functions and authorizers."""

    @staticmethod
    def headers(request):
        """Returns the headers of a request with lowercase names, repeated ones joined by commas."""
        joined = {}
        for name, value in request.headers:
            key = name.lower()
            joined[key] = f"{joined[key]},{value}" if key in joined else value
        return joined

    @staticmethod
    def context(api, stage, route_key, request, source):
        """Returns the request context of a request to an HTTP API."""
        now = datetime.datetime.now(datetime.timezone.utc)
        return {
            "accountId": api.backend.account_id,
            "apiId": api.api_id,
            "domainName": request.host,
            "domainPrefix": request.host.split(".")[0],
            "http": {
                "method": request.method,
                "path": request.path,
                "protocol": request.version,
                "sourceIp": source,
                "userAgent": request.header("user-agent") or "",
            },
            "requestId": str(uuid.uuid4()),
            "routeKey": route_key,
            "stage": stage,
            "time": now.strftime("%d/%b/%Y:%H:%M:%S +0000"),
            "timeEpoch": int(now.timestamp() * 1000),
        }

    def common(self, api, stage, route, parameters, request, path, source):
        """Returns the fields the request event and the authorizer event share."""
        headers = self.headers(request)
        queries = {}
        for key, value in urllib.parse.parse_qsl(request.query, keep_blank_values=True):
            queries[key] = f"{queries[key]},{value}" if key in queries else value
        cookies = [item.strip() for item in (headers.pop("cookie", "") or "").split(";") if item.strip()]
        event = {
            "version": "2.0",
            "routeKey": route.route_key,
            "rawPath": path,
            "rawQueryString": request.query,
            "headers": headers,
            "requestContext": self.context(api, stage, route.route_key, request, source),
        }
        if cookies:
            event["cookies"] = cookies
        if queries:
            event["queryStringParameters"] = queries
        if parameters:
            event["pathParameters"] = parameters
        return event

    def request(self, api, stage, route, parameters, request, path, source, body, authorizer):
        """Returns the 2.0 event of an AWS_PROXY integration."""
        event = self.common(api, stage, route, parameters, request, path, source)
        if authorizer is not None:
            event["requestContext"]["authorizer"] = {"lambda": authorizer}
        if body:
            try:
                event["body"] = body.decode("utf-8")
                event["isBase64Encoded"] = False
            except UnicodeDecodeError:
                event["body"] = base64.b64encode(body).decode("ascii")
                event["isBase64Encoded"] = True
        else:
            event["isBase64Encoded"] = False
        return event

    def authorizer(self, api, stage, route, parameters, request, path, source, identity):
        """Returns the 2.0 event of a REQUEST authorizer."""
        event = self.common(api, stage, route, parameters, request, path, source)
        event["type"] = "REQUEST"
        event["routeArn"] = (
            f"arn:aws:execute-api:{api.backend.region_name}:{api.backend.account_id}:{api.api_id}/{stage}/"
            f"{request.method}{path}"
        )
        event["identitySource"] = identity
        return event


class HttpApis:
    """The data plane of the HTTP APIs: serves each request to the endpoint of an API as API Gateway would."""

    HOST = re.compile(r"^([a-z0-9]+)\.execute-api\.([a-z0-9-]+)\.amazonaws\.com$")
    PORT = 443

    def __init__(self, backends, load_balancers, invoker, address, port=PORT):
        """Takes the Moto API Gateway v2 backends, the load balancer data plane, the Lambda invoker, the address of
        the VPC links and the port of the endpoints."""
        self.backends = backends
        self.port = port
        self.load_balancers = load_balancers
        self.invoker = invoker
        self.address = address
        self.routes = RouteKeys()
        self.events = HttpApiEvents()
        self.cache = {}
        self.lock = threading.Lock()

    def every_api(self):
        """Yields each HTTP API with its endpoint enabled."""
        for _, regions in list(self.backends.items()):
            for _, backend in list(regions.items()):
                for api in list(backend.apis.values()):
                    if api.protocol_type == "HTTP" and not api.disable_execute_api_endpoint:
                        yield api

    def find(self, host):
        """Returns the HTTP API whose endpoint is a host name, or None."""
        match = self.HOST.match((host or "").lower())
        if match is None:
            return None
        return next((api for api in self.every_api() if api.api_id == match.group(1)), None)

    def serves(self, host):
        """Tells whether a host name is the endpoint of an HTTP API."""
        return self.find(host) is not None

    def owns(self, host):
        """Tells whether a host name is a name AWS gives this data plane, which the DNS of the emulator answers."""
        return self.serves(host)

    def ports(self):
        """Returns the port of the endpoints when there is an HTTP API."""
        return {self.port} if any(True for _ in self.every_api()) else set()

    @staticmethod
    def stage_of(api, path):
        """Returns the stage a path reaches and the path without it, or None."""
        segments = path.split("/")
        if len(segments) > 1 and segments[1] in api.stages and segments[1] != "$default":
            return segments[1], "/" + "/".join(segments[2:])
        if "$default" in api.stages:
            return "$default", path
        return None

    @staticmethod
    def message(connection, status, text):
        """Answers an API Gateway error with its JSON message."""
        HttpExchange.respond(connection, status, "application/json", json.dumps({"message": text}), server="")

    def answer(self, connection, request, rest, source, port, secure):
        """Answers one request to the endpoint of an HTTP API."""
        api = self.find(request.served_host)
        staged = self.stage_of(api, request.path)
        if staged is None:
            return self.message(connection, 404, "Not Found")
        stage, path = staged
        chosen = self.routes.choose(list(api.routes.values()), request.method, path)
        if chosen is None:
            return self.message(connection, 404, "Not Found")
        route, parameters = chosen
        authorized = self.authorize(api, stage, route, parameters, request, path, source)
        if isinstance(authorized, tuple):
            return self.message(connection, *authorized)
        integration = api.integrations.get((route.target or "").split("/")[-1])
        if integration is None:
            return self.message(connection, 500, "Internal Server Error")
        if integration.integration_type == "AWS_PROXY":
            body = HttpExchange.read_body(connection, request, rest)
            return self.invoke(connection, api, stage, route, parameters, request, path, source, body, authorized)
        if integration.integration_type == "HTTP_PROXY" and integration.connection_type == "VPC_LINK":
            return self.through_vpc_link(connection, integration, request, rest, path, source)
        return self.message(connection, 500, "Internal Server Error")

    def identity(self, authorizer, request):
        """Returns the values of the identity sources of an authorizer, or None when one is missing."""
        values = []
        for source in authorizer.identity_source or []:
            if source.startswith("$request.header."):
                value = request.header(source[len("$request.header.") :])
            elif source.startswith("$request.querystring."):
                key = source[len("$request.querystring.") :]
                value = next((item for name, item in request.query_pairs() if name == key), None)
            else:
                value = None
            if not value:
                return None
            values.append(value)
        return values

    def authorize(self, api, stage, route, parameters, request, path, source):
        """Returns the context a route's authorizer allows the request with, None without one, or the error status."""
        if (route.authorization_type or "NONE") != "CUSTOM":
            return None
        authorizer = api.authorizers.get(route.authorizer_id)
        if authorizer is None:
            return 500, "Internal Server Error"
        identity = self.identity(authorizer, request)
        if identity is None:
            return 401, "Unauthorized"
        key = (api.api_id, authorizer.id, tuple(identity))
        now = time.monotonic()
        with self.lock:
            cached = self.cache.get(key)
        if cached is not None and cached[0] > now:
            result = cached[1]
        else:
            event = self.events.authorizer(api, stage, route, parameters, request, path, source, identity)
            try:
                result = self.invoker.invoke(authorizer.authorizer_uri, event)
            except Exception as error:
                print(f"http apis: authorizer {authorizer.name}: {error}", flush=True)
                return 500, "Internal Server Error"
            ttl = int(authorizer.auth_result_ttl or 0)
            if ttl > 0:
                with self.lock:
                    self.cache[key] = (now + ttl, result)
        if not self.allows(result, authorizer):
            return 403, "Forbidden"
        return (result or {}).get("context") or {}

    @staticmethod
    def allows(result, authorizer):
        """Tells whether an authorizer result allows the request, as a simple response or an IAM policy."""
        if not isinstance(result, dict):
            return False
        if authorizer.enable_simple_response:
            return result.get("isAuthorized") is True
        statements = (result.get("policyDocument") or {}).get("Statement") or []
        effects = [item.get("Effect") for item in statements]
        return "Allow" in effects and "Deny" not in effects

    def invoke(self, connection, api, stage, route, parameters, request, path, source, body, authorizer):
        """Answers a request with what its Lambda function returns."""
        event = self.events.request(api, stage, route, parameters, request, path, source, body, authorizer)
        integration = api.integrations.get((route.target or "").split("/")[-1])
        try:
            result = self.invoker.invoke(integration.integration_uri, event)
        except Exception as error:
            print(f"http apis: integration {integration.id}: {error}", flush=True)
            return self.message(connection, 500, "Internal Server Error")
        if not isinstance(result, dict) or "statusCode" not in result:
            return HttpExchange.respond(connection, 200, "application/json", json.dumps(result), server="")
        payload = result.get("body") or ""
        payload = base64.b64decode(payload) if result.get("isBase64Encoded") else payload.encode("utf-8")
        headers = [(name, str(value)) for name, value in (result.get("headers") or {}).items()]
        for name, values in (result.get("multiValueHeaders") or {}).items():
            headers += [(name, str(value)) for value in values]
        headers += [("Set-Cookie", cookie) for cookie in result.get("cookies") or []]
        content_type = next((value for name, value in headers if name.lower() == "content-type"), None)
        headers = [(name, value) for name, value in headers if name.lower() not in ("content-type", "content-length")]
        HttpExchange.respond(
            connection, int(result["statusCode"]), content_type or "application/json", payload, headers, server=""
        )

    def through_vpc_link(self, connection, integration, request, rest, path, source):
        """Sends a request through a VPC link to the listener of an internal load balancer, with the client address
        in X-Forwarded-For."""
        found = self.load_balancers.directory.listener_by_arn(integration.integration_uri)
        if found is None:
            return self.message(connection, 503, "Service Unavailable")
        backend, balancer, listener = found
        server_name = (integration.tls_config or {}).get("serverNameToVerify")
        host = server_name or balancer.dns_name
        forwarded_for = request.header("x-forwarded-for")
        headers = [(name, value) for name, value in request.headers if name.lower() not in ("host", "x-forwarded-for")]
        headers.append(("X-Forwarded-For", f"{forwarded_for}, {source}" if forwarded_for else source))
        target = path + (f"?{request.query}" if request.query else "")
        forwarded = HttpRequestHead(request.method, target, request.version, [("Host", host)] + headers)
        self.load_balancers.answer_listener(
            connection,
            forwarded,
            rest,
            self.address,
            int(listener.port),
            (listener.protocol or "HTTP").upper() == "HTTPS",
            backend,
            listener,
        )
