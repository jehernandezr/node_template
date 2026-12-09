"""Issues the certificate of each host name the emulator serves over TLS, signed by the CA of the emulator.

The data planes of the emulator answer for host names AWS gives, such as the DNS name of a load balancer, each with
the certificate AWS would present for it. emulator-cli.ts creates one CA per stack and every client of the emulator
trusts it, so a certificate for a name, issued by that CA when a client first asks for the name, verifies as AWS's
does.
"""

import datetime
import ssl
import tempfile
import threading


class EmulatorCertificates:
    """Creates and keeps one TLS server context per host name, with a certificate the emulator CA signs."""

    VALID_DAYS = 365
    COMMON_NAME_LIMIT = 64

    def __init__(self, ca_certificate_path, ca_key_path):
        """Takes the paths of the PEM certificate and key of the emulator CA."""
        self.ca_certificate_path = ca_certificate_path
        self.ca_key_path = ca_key_path
        self.contexts = {}
        self.lock = threading.Lock()

    def context(self, name):
        """Returns the TLS server context of a host name, issuing its certificate the first time."""
        name = (name or "localhost").lower()
        with self.lock:
            if name not in self.contexts:
                self.contexts[name] = self.issue(name)
            return self.contexts[name]

    def issue(self, name):
        """Issues a certificate for a host name and returns a TLS server context that presents it."""
        from cryptography import x509
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID

        with open(self.ca_certificate_path, "rb") as file:
            authority = x509.load_pem_x509_certificate(file.read())
        with open(self.ca_key_path, "rb") as file:
            authority_key = serialization.load_pem_private_key(file.read(), password=None)
        key = ec.generate_private_key(ec.SECP256R1())
        now = datetime.datetime.now(datetime.timezone.utc)
        fits = len(name) <= self.COMMON_NAME_LIMIT
        certificate = (
            x509.CertificateBuilder()
            .subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, name)] if fits else []))
            .issuer_name(authority.subject)
            .public_key(key.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(now - datetime.timedelta(minutes=5))
            .not_valid_after(now + datetime.timedelta(days=self.VALID_DAYS))
            .add_extension(x509.SubjectAlternativeName([x509.DNSName(name)]), critical=not fits)
            .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
            .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(authority.public_key()), critical=False)
            .add_extension(x509.SubjectKeyIdentifier.from_public_key(key.public_key()), critical=False)
            .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]), critical=False)
            .sign(authority_key, hashes.SHA256())
        )
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.set_alpn_protocols(["http/1.1"])
        with tempfile.NamedTemporaryFile() as chain, tempfile.NamedTemporaryFile() as private:
            chain.write(certificate.public_bytes(serialization.Encoding.PEM))
            chain.write(authority.public_bytes(serialization.Encoding.PEM))
            chain.flush()
            private.write(
                key.private_bytes(
                    serialization.Encoding.PEM,
                    serialization.PrivateFormat.PKCS8,
                    serialization.NoEncryption(),
                )
            )
            private.flush()
            context.load_cert_chain(chain.name, private.name)
        return context
