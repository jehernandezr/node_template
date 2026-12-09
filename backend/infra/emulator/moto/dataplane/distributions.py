"""Serves the CloudFront distributions of the Moto server, the CloudFront data plane.

Moto 5.2 records distributions but serves no request. In the full profile the DNS of the emulator resolves the domain
name of each distribution, `<id>.cloudfront.net`, to the Moto container, and a Route 53 alias of an alternate domain
name to it as well, and the frontend hands this data plane each request whose Host is one of them. It serves it as a
CloudFront edge would, without caching:

- the distribution is the one whose domain name or alternate domain name, wildcards included, the Host names; the
  cache behavior is the first ordered one whose path pattern matches the path, or the default one;
- an HTTP request to a behavior that redirects to HTTPS gets a 301 to the same URL over HTTPS, and one to an
  HTTPS-only behavior a 403, as does a method the behavior does not allow;
- an S3 origin reads the object from the S3 of the emulator, the default root object for `/`, and answers 403 for a
  missing key when it signs with an origin access control, as S3 then denies the read;
- a custom origin gets the request over the protocol and port of its origin protocol policy, with the headers,
  cookies and query string of the origin request policy of the behavior, Host being the domain of the origin unless
  the policy forwards the viewer one, its custom headers, X-Forwarded-For and Via; a WebSocket upgrade stays open;
- an error status that a custom error response names is answered with its page, read through the behavior of the page
  path, and its response code; every response gets the headers of the response headers policy of its behavior.
"""

import fnmatch
import uuid

from dataplane.http import HttpExchange, HttpRequestHead, HttpResponseHead


class CacheBehaviors:
    """Chooses the cache behavior of a request among the ordered behaviors of a distribution, as CloudFront does."""

    @staticmethod
    def items(container):
        """Returns the items of a CloudFront list, as Moto keeps it."""
        if not container:
            return []
        found = container.get("Items") if isinstance(container, dict) else container
        return list(found or [])

    def choose(self, config, path):
        """Returns the first ordered behavior whose path pattern matches a path, or the default behavior."""
        for behavior in self.items(getattr(config, "CacheBehaviors", None)):
            pattern = behavior.path_pattern.lstrip("/")
            if fnmatch.fnmatchcase(path.lstrip("/"), pattern.replace("[", "[[]")):
                return behavior
        return config.DefaultCacheBehavior


class OriginRequests:
    """Builds the headers CloudFront sends to a custom origin, by the origin request policy of a behavior."""

    HOP = ("connection", "keep-alive", "proxy-connection", "x-forwarded-for", "via", "host")
    BODY = ("content-length", "content-type", "transfer-encoding", "upgrade", "sec-websocket-key")
    WEBSOCKET = "sec-websocket-"

    def kept(self, config, name):
        """Tells whether the origin request policy forwards a viewer header."""
        lowered = name.lower()
        if lowered in self.BODY or lowered.startswith(self.WEBSOCKET):
            return True
        headers = (config or {}).get("HeadersConfig") or {}
        behavior = headers.get("HeaderBehavior", "none")
        listed = [item.lower() for item in CacheBehaviors.items(headers.get("Headers"))]
        if lowered == "cookie":
            return ((config or {}).get("CookiesConfig") or {}).get("CookieBehavior", "none") != "none"
        if behavior in ("allViewer", "allViewerAndWhitelistCloudFront"):
            return True
        if behavior == "allExcept":
            return lowered not in listed
        if behavior == "whitelist":
            return lowered in listed
        return False

    def forwards_host(self, config):
        """Tells whether the origin request policy forwards the Host of the viewer."""
        headers = (config or {}).get("HeadersConfig") or {}
        behavior = headers.get("HeaderBehavior", "none")
        listed = [item.lower() for item in CacheBehaviors.items(headers.get("Headers"))]
        return behavior in ("allViewer", "allViewerAndWhitelistCloudFront") or (
            behavior == "whitelist" and "host" in listed
        )

    def query(self, config, request):
        """Returns the query string the origin request policy forwards."""
        behavior = ((config or {}).get("QueryStringsConfig") or {}).get("QueryStringBehavior", "none")
        return request.query if behavior != "none" else ""

    def headers(self, config, request, origin, secure, source, request_id):
        """Returns the headers of the request to a custom origin."""
        headers = [(name, value) for name, value in request.headers if name.lower() not in self.HOP]
        headers = [(name, value) for name, value in headers if self.kept(config, name)]
        host = request.header("host") if self.forwards_host(config) else origin.domain_name
        forwarded = request.header("x-forwarded-for")
        headers += [
            ("Host", host),
            ("X-Forwarded-For", f"{forwarded}, {source}" if forwarded else source),
            ("Via", f"{request.version.split('/')[-1]} {request_id[:16]}.cloudfront.net (CloudFront)"),
            ("X-Amz-Cf-Id", request_id),
        ]
        if not any(name.lower() == "user-agent" for name, _ in headers):
            headers.append(("User-Agent", "Amazon CloudFront"))
        whitelisted = [
            item.lower()
            for item in CacheBehaviors.items((((config or {}).get("HeadersConfig") or {}).get("Headers")))
        ]
        for name, value in (
            ("CloudFront-Forwarded-Proto", "https" if secure else "http"),
            ("CloudFront-Viewer-Address", f"{source}:0"),
            ("CloudFront-Viewer-Http-Version", request.version.split("/")[-1]),
        ):
            if name.lower() in whitelisted:
                headers.append((name, value))
        for item in CacheBehaviors.items(origin.custom_headers):
            headers = [(name, value) for name, value in headers if name.lower() != item["HeaderName"].lower()]
            headers.append((item["HeaderName"], item["HeaderValue"]))
        return headers


class ResponseHeaders:
    """Adds the headers of a response headers policy to a response, as CloudFront does."""

    @staticmethod
    def apply(head, config):
        """Sets on a response head the security and custom headers of a policy and removes the ones it removes."""
        if not config:
            return head
        security = config.get("SecurityHeadersConfig") or {}
        sts = security.get("StrictTransportSecurity")
        if sts:
            value = f"max-age={sts.get('AccessControlMaxAgeSec', 0)}"
            value += "; includeSubDomains" if sts.get("IncludeSubdomains") else ""
            value += "; preload" if sts.get("Preload") else ""
            head.set("Strict-Transport-Security", value, sts.get("Override", False))
        if security.get("ContentTypeOptions"):
            head.set("X-Content-Type-Options", "nosniff", security["ContentTypeOptions"].get("Override", False))
        frame = security.get("FrameOptions")
        if frame:
            head.set("X-Frame-Options", frame.get("FrameOption", "DENY"), frame.get("Override", False))
        referrer = security.get("ReferrerPolicy")
        if referrer:
            head.set("Referrer-Policy", referrer.get("ReferrerPolicy", ""), referrer.get("Override", False))
        xss = security.get("XSSProtection")
        if xss:
            value = "1" if xss.get("Protection") else "0"
            value += "; mode=block" if xss.get("ModeBlock") else ""
            value += f"; report={xss['ReportUri']}" if xss.get("ReportUri") else ""
            head.set("X-XSS-Protection", value, xss.get("Override", False))
        csp = security.get("ContentSecurityPolicy")
        if csp:
            head.set("Content-Security-Policy", csp.get("ContentSecurityPolicy", ""), csp.get("Override", False))
        for item in CacheBehaviors.items(config.get("CustomHeadersConfig")):
            head.set(item["Header"], item["Value"], item.get("Override", False))
        for item in CacheBehaviors.items(config.get("RemoveHeadersConfig")):
            head.remove(item["Header"])
        return head


class S3Origins:
    """Reads the objects of an S3 origin from the S3 of the emulator."""

    CREDENTIAL = "test"

    def __init__(self, endpoint, client_factory):
        """Takes the AWS endpoint of the S3 of the emulator and a function that creates a boto3 client."""
        self.endpoint = endpoint
        self.client_factory = client_factory

    @staticmethod
    def is_s3(origin):
        """Tells whether an origin is an S3 bucket rather than a custom origin."""
        return getattr(origin, "custom_origin_config", None) is None and ".s3" in origin.domain_name

    def read(self, origin, key, account, method):
        """Returns the status, headers and body of an object of an S3 origin, as the origin answers CloudFront."""
        from botocore.exceptions import ClientError

        bucket = origin.domain_name.split(".s3")[0]
        client = self.client_factory(
            "s3",
            endpoint_url=self.endpoint,
            region_name="us-east-1",
            aws_access_key_id=account,
            aws_secret_access_key=self.CREDENTIAL,
        )
        try:
            if method == "HEAD":
                answer, body = client.head_object(Bucket=bucket, Key=key), b""
            else:
                answer = client.get_object(Bucket=bucket, Key=key)
                body = answer["Body"].read()
        except ClientError as error:
            code = error.response.get("Error", {}).get("Code", "")
            signed = bool(getattr(origin, "origin_access_control_id", ""))
            status = 403 if code in ("AccessDenied", "403") or signed else 404
            return status, [("Content-Type", "application/xml")], b""
        headers = [("Content-Type", answer.get("ContentType") or "binary/octet-stream")]
        if answer.get("ETag"):
            headers.append(("ETag", answer["ETag"]))
        if answer.get("LastModified"):
            headers.append(("Last-Modified", answer["LastModified"].strftime("%a, %d %b %Y %H:%M:%S GMT")))
        if answer.get("CacheControl"):
            headers.append(("Cache-Control", answer["CacheControl"]))
        return 200, headers, body


class Distributions:
    """The data plane of CloudFront: serves each request to a distribution as an edge would."""

    PORTS = {80, 443}

    def __init__(self, backends, s3, opener, policies):
        """Takes the Moto CloudFront backends, the S3 origin reader, a function that opens a connection to a custom
        origin and a function that returns the stored policies of a kind on a backend."""
        self.backends = backends
        self.s3 = s3
        self.opener = opener
        self.policies = policies
        self.behaviors = CacheBehaviors()
        self.origin_requests = OriginRequests()

    def every_distribution(self):
        """Yields each enabled distribution with its backend."""
        for _, partitions in list(self.backends.items()):
            for _, backend in list(partitions.items()):
                for distribution in list(backend.distributions.values()):
                    if getattr(distribution.distribution_config, "Enabled", True) not in (False, "false"):
                        yield backend, distribution

    def owns(self, host):
        """Tells whether a host name is the domain name CloudFront gave a distribution."""
        host = (host or "").lower()
        return any(distribution.domain_name.lower() == host for _, distribution in self.every_distribution())

    def find(self, host):
        """Returns the backend and distribution a host name reaches, by its domain name or an alternate one."""
        host = (host or "").lower()
        for backend, distribution in self.every_distribution():
            aliases = [item.lower() for item in CacheBehaviors.items(distribution.distribution_config.Aliases)]
            if distribution.domain_name.lower() == host or host in aliases:
                return backend, distribution
            if any(item.startswith("*.") and host.endswith(item[1:]) and host.count(".") == item.count(".") for item in aliases):
                return backend, distribution
        return None

    def serves(self, host):
        """Tells whether a host name reaches a distribution."""
        return self.find(host) is not None

    def ports(self):
        """Returns the ports of the edge when there is a distribution."""
        return set(self.PORTS) if any(True for _ in self.every_distribution()) else set()

    def policy(self, backend, kind, policy_id):
        """Returns the configuration of a stored policy, or None."""
        if not policy_id:
            return None
        stored = self.policies(backend, kind).get(policy_id)
        return stored["config"] if stored else None

    @staticmethod
    def edge_headers(head, request_id):
        """Adds the headers every CloudFront response carries."""
        head.set("Via", f"1.1 {request_id[:16]}.cloudfront.net (CloudFront)")
        head.set("X-Cache", "Miss from cloudfront")
        head.set("X-Amz-Cf-Pop", "EMU1-C1")
        head.set("X-Amz-Cf-Id", request_id)
        return head

    def errors(self, config):
        """Returns the custom error responses of a distribution by error code."""
        return {int(item["ErrorCode"]): item for item in CacheBehaviors.items(getattr(config, "CustomErrorResponses", None))}

    def answer(self, connection, request, rest, source, port, secure):
        """Answers one request to a distribution."""
        backend, distribution = self.find(request.served_host)
        config = distribution.distribution_config
        behavior = self.behaviors.choose(config, request.path)
        request_id = uuid.uuid4().hex
        if not secure and behavior.viewer_protocol_policy == "redirect-to-https":
            location = f"https://{request.host}{request.target}"
            return self.send(connection, backend, behavior, HttpResponseHead("HTTP/1.1", 301, "Moved Permanently", [("Location", location)]), b"", request_id)
        if (not secure and behavior.viewer_protocol_policy == "https-only") or request.method not in behavior.allowed_methods.items:
            return self.send(connection, backend, behavior, HttpResponseHead("HTTP/1.1", 403, "Forbidden", [("Content-Type", "text/html")]), b"", request_id)
        origin = self.origin(config, behavior)
        errors = self.errors(config)
        if S3Origins.is_s3(origin):
            status, headers, body = self.s3.read(origin, self.key(config, origin, request.path), distribution.arn.split(":")[4], request.method)
            if status in errors:
                return self.error_page(connection, backend, distribution, errors[status], status, request_id)
            head = HttpResponseHead("HTTP/1.1", status, HttpExchange.reason(status), headers)
            return self.send(connection, backend, behavior, head, body if request.method != "HEAD" else b"", request_id)
        self.custom(connection, backend, distribution, behavior, origin, request, rest, source, secure, errors, request_id)

    @staticmethod
    def origin(config, behavior):
        """Returns the origin a behavior targets."""
        return next(item for item in CacheBehaviors.items(config.Origins) if item.id == behavior.target_origin_id)

    @staticmethod
    def key(config, origin, path):
        """Returns the S3 key of a path, the default root object for `/`."""
        if path == "/" and getattr(config, "DefaultRootObject", ""):
            path = "/" + config.DefaultRootObject
        return (origin.origin_path.rstrip("/") + path).lstrip("/")

    def send(self, connection, backend, behavior, head, body, request_id):
        """Answers a response the edge builds, with the headers of the response headers policy of the behavior."""
        head.remove("Content-Length")
        head.set("Content-Length", str(len(body)))
        head.set("Connection", "close")
        head.set("Server", head.header("Server") or "CloudFront", True)
        self.edge_headers(head, request_id)
        ResponseHeaders.apply(head, self.policy(backend, "response_headers", behavior.response_headers_policy_id))
        connection.sendall(head.encode() + body)

    def error_page(self, connection, backend, distribution, error, status, request_id):
        """Answers an error status with the page of its custom error response, read through the behavior of its path."""
        config = distribution.distribution_config
        page = error.get("ResponsePagePath")
        code = int(error.get("ResponseCode") or status)
        behavior = self.behaviors.choose(config, page or "/")
        origin = self.origin(config, behavior)
        if not page or not S3Origins.is_s3(origin):
            head = HttpResponseHead("HTTP/1.1", code, HttpExchange.reason(code), [("Content-Type", "text/html")])
            return self.send(connection, backend, behavior, head, b"", request_id)
        found, headers, body = self.s3.read(origin, self.key(config, origin, page), distribution.arn.split(":")[4], "GET")
        head = HttpResponseHead("HTTP/1.1", code if found == 200 else found, HttpExchange.reason(code if found == 200 else found), headers)
        self.send(connection, backend, behavior, head, body, request_id)

    def custom(self, connection, backend, distribution, behavior, origin, request, rest, source, secure, errors, request_id):
        """Sends a request to a custom origin and relays its answer with the headers of the edge."""
        settings = origin.custom_origin_config
        protocol = settings.origin_protocol_policy
        tls = protocol == "https-only" or (protocol == "match-viewer" and secure)
        origin_port = int(settings.https_port if tls else settings.http_port)
        policy = self.policy(backend, "origin_request", behavior.origin_request_policy_id)
        query = self.origin_requests.query(policy, request) if policy is not None else request.query
        target = origin.origin_path.rstrip("/") + request.path + (f"?{query}" if query else "")
        headers = self.origin_requests.headers(policy, request, origin, secure, source, request_id)
        upstream_request = HttpRequestHead(request.method, target, request.version, headers).encode([])
        try:
            upstream = self.opener(origin.domain_name, origin_port, tls)
        except OSError:
            head = HttpResponseHead("HTTP/1.1", 502, "Bad Gateway", [("Content-Type", "text/html")])
            return self.send(connection, backend, behavior, head, b"", request_id)
        response_policy = self.policy(backend, "response_headers", behavior.response_headers_policy_id)

        def edge(head):
            if head.status in errors:
                return None
            self.edge_headers(head, request_id)
            return ResponseHeaders.apply(head, response_policy)

        try:
            answered = HttpExchange.relay(connection, upstream, upstream_request + rest, edge)
        finally:
            upstream.close()
        if answered is None:
            head = HttpResponseHead("HTTP/1.1", 502, "Bad Gateway", [("Content-Type", "text/html")])
            return self.send(connection, backend, behavior, head, b"", request_id)
        if answered.status in errors:
            self.error_page(connection, backend, distribution, errors[answered.status], answered.status, request_id)
