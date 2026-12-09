"""Serves the public endpoints of the AWS APIs, `<service>.<region>.amazonaws.com`, with the AWS router of the emulator.

A program that names an AWS endpoint instead of reading AWS_ENDPOINT_URL, as OpenObserve names the endpoint of S3,
reaches the emulator as it reaches AWS: the DNS of the emulator answers every `amazonaws.com` name that no other data
plane serves with the Moto container, the frontend completes TLS with a certificate of the emulator CA for that name,
and this plane relays the request to the AWS router. A virtual-hosted S3 request, `<bucket>.s3.<region>.amazonaws.com`,
is relayed in path style, `/<bucket>/<key>`, which the emulators of S3 serve for any host.
"""

import re

from dataplane.http import HttpExchange, HttpRequestHead


class AwsEndpoints:
    """Relays the requests to the public endpoints of the AWS APIs to the AWS router of the emulator."""

    DOMAIN = ".amazonaws.com"
    OTHER_PLANES = (".elb.amazonaws.com", ".execute-api.")
    S3_VIRTUAL_HOST = re.compile(r"^(?P<bucket>[a-z0-9][a-z0-9.-]*)\.s3[.-](?:[a-z0-9-]+\.)?amazonaws\.com$")
    PORTS = (80, 443)

    def __init__(self, router):
        """Takes the address of the AWS router, `http://<host>:<port>`."""
        address = router.removeprefix("http://").rstrip("/")
        host, _, port = address.partition(":")
        self.router = (host, int(port or 80))

    def owns(self, name):
        """Tells whether a name is the endpoint of an AWS API that no other data plane serves."""
        name = (name or "").lower().rstrip(".")
        return name.endswith(self.DOMAIN) and not any(part in name for part in self.OTHER_PLANES)

    def serves(self, host):
        """Tells whether a request to a host is one this plane relays."""
        return self.owns(host)

    def ports(self):
        """Returns the ports of the AWS endpoints: HTTPS and HTTP."""
        return set(self.PORTS)

    def path_style(self, request):
        """Returns a virtual-hosted S3 request in path style, or the request as it came."""
        match = self.S3_VIRTUAL_HOST.match(request.host)
        if match is None:
            return request
        target = f"/{match.group('bucket')}{request.target if request.target.startswith('/') else '/' + request.target}"
        return HttpRequestHead(request.method, target, request.version, request.headers)

    def answer(self, connection, request, rest, source, port, secure):
        """Relays one request to the AWS router and the exchange until either side closes."""
        try:
            upstream = HttpExchange.connect(*self.router)
        except OSError:
            return HttpExchange.respond(connection, 502, "text/plain", "The AWS router of the emulator is down.\n")
        try:
            upstream.sendall(self.path_style(request).encode([]) + rest)
            HttpExchange.splice(connection, upstream)
        finally:
            upstream.close()
