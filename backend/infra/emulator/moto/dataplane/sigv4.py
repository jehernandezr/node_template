"""Checks the Signature Version 4 of a request as an AWS service does, with the secret of the key that signed it."""

import datetime
import hashlib
import hmac
import re
import urllib.parse


class SigV4Request:
    """The parts of the Authorization header of a SigV4 request."""

    HEADER = re.compile(
        r"^AWS4-HMAC-SHA256\s+Credential=([^/,\s]+)/(\d{8})/([^/]+)/([^/]+)/aws4_request,\s*"
        r"SignedHeaders=([^,\s]+),\s*Signature=([0-9a-f]{64})$"
    )

    def __init__(self, access_key_id, date, region, service, signed_headers, signature):
        """Takes the access key id, the date, region and service of the scope, the signed headers and the signature."""
        self.access_key_id = access_key_id
        self.date = date
        self.region = region
        self.service = service
        self.signed_headers = signed_headers
        self.signature = signature

    @staticmethod
    def parse(authorization):
        """Returns the parts of an Authorization header, or None when it is not a SigV4 one."""
        match = SigV4Request.HEADER.match((authorization or "").strip())
        if match is None:
            return None
        key, date, region, service, headers, signature = match.groups()
        return SigV4Request(key, date, region, service, headers.split(";"), signature)

    @property
    def scope(self):
        """Returns the credential scope of the signature."""
        return f"{self.date}/{self.region}/{self.service}/aws4_request"


class SigV4Verifier:
    """Recomputes the signature of a request with a secret and compares it with the one the request carries."""

    SKEW = datetime.timedelta(minutes=15)
    UNRESERVED = "-_.~"

    @staticmethod
    def canonical_path(path):
        """Returns the canonical URI of a path as the AWS SDKs sign it for every service but S3: encoded again."""
        return urllib.parse.quote(path or "/", safe="/" + SigV4Verifier.UNRESERVED)

    @staticmethod
    def canonical_query(query):
        """Returns the canonical query string: each key and value encoded, sorted by key and value."""
        pairs = urllib.parse.parse_qsl(query or "", keep_blank_values=True)
        encoded = sorted(
            (urllib.parse.quote(key, safe=SigV4Verifier.UNRESERVED), urllib.parse.quote(value, safe=SigV4Verifier.UNRESERVED))
            for key, value in pairs
        )
        return "&".join(f"{key}={value}" for key, value in encoded)

    @staticmethod
    def header_value(request, name):
        """Returns the values of a header joined by commas, trimmed and with inner spaces collapsed, or None."""
        values = [value for key, value in request.headers if key.lower() == name]
        if not values:
            return None
        return ",".join(re.sub(r"\s+", " ", value.strip()) for value in values)

    @staticmethod
    def payload_hash(request, body):
        """Returns the payload hash the request declares, or the SHA-256 of its body."""
        declared = request.header("x-amz-content-sha256")
        return declared if declared else hashlib.sha256(body or b"").hexdigest()

    @staticmethod
    def key(secret, date, region, service):
        """Returns the signing key of a scope."""
        signed = ("AWS4" + secret).encode("utf-8")
        for part in (date, region, service, "aws4_request"):
            signed = hmac.new(signed, part.encode("utf-8"), hashlib.sha256).digest()
        return signed

    def problem(self, request, body, signature, secret, now):
        """Returns why a request does not carry a valid signature of a secret, or None when it does."""
        stamp = request.header("x-amz-date")
        if stamp is None:
            return "the request has no X-Amz-Date"
        try:
            signed_at = datetime.datetime.strptime(stamp, "%Y%m%dT%H%M%SZ").replace(tzinfo=datetime.timezone.utc)
        except ValueError:
            return "X-Amz-Date is not a SigV4 date"
        if abs(now - signed_at) > self.SKEW or stamp[:8] != signature.date:
            return "the signature is not current"
        headers = []
        for name in signature.signed_headers:
            value = self.header_value(request, name)
            if value is None:
                return f"the signed header {name} is missing"
            headers.append(f"{name}:{value}\n")
        canonical = "\n".join(
            [
                request.method,
                self.canonical_path(request.path),
                self.canonical_query(request.query),
                "".join(headers),
                ";".join(signature.signed_headers),
                self.payload_hash(request, body),
            ]
        )
        text = "\n".join(
            ["AWS4-HMAC-SHA256", stamp, signature.scope, hashlib.sha256(canonical.encode("utf-8")).hexdigest()]
        )
        key = self.key(secret, signature.date, signature.region, signature.service)
        expected = hmac.new(key, text.encode("utf-8"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, signature.signature):
            return "the signature does not match"
        return None
