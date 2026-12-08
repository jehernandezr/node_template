"""Receives the mail SES sends to an address its active receipt rule set covers, as SES receiving does.

In AWS a message SES sends to a domain that receives through SES comes back in through its MX record, runs through
the rules of the active receipt rule set and, for an SNS action, reaches its topic as a Received notification with the
whole message. Moto keeps what it sends and never receives it, so nothing reaches the topic. Each message Moto sends
now goes through the active rule set: every enabled rule whose recipients cover a recipient publishes the
notification of SES to the topic of each SNS action, through the AWS endpoint of the emulator, with the MIME content
SES builds for a simple message, text and HTML parts included.
"""

import base64
import datetime
import email
import email.policy
import email.utils
import functools
import json
import logging
import threading
from email.message import EmailMessage
from os import environ

LOG = logging.getLogger(__name__)


class SesReceivingRules:
    """Finds the rules of the active receipt rule set that receive a recipient, as SES matches them."""

    @staticmethod
    def covers(pattern, recipient):
        """Tells whether a recipient of a rule (an address, a domain or a `.domain` of its subdomains) covers an
        address."""
        pattern = pattern.lower()
        address = recipient.lower()
        domain = address.rpartition("@")[2]
        if "@" in pattern:
            return address == pattern
        if pattern.startswith("."):
            return domain.endswith(pattern)
        return domain == pattern

    @staticmethod
    def matching(rule_sets, recipients):
        """Returns each enabled rule of the active rule set with the recipients it receives, in rule order."""
        active = next((rule_set for rule_set in rule_sets.values() if rule_set.is_active), None)
        if active is None:
            return []
        matches = []
        for rule in active.rules:
            if str(rule.get("Enabled", "false")).lower() != "true":
                continue
            patterns = rule.get("Recipients") or []
            received = [
                address
                for address in recipients
                if not patterns or any(SesReceivingRules.covers(pattern, address) for pattern in patterns)
            ]
            if received:
                matches.append((rule, received))
        return matches


class SesReceivedNotifications:
    """Builds the content and the Received notification SES publishes for a message a rule receives."""

    ENCODINGS = {"base64": "BASE64", "utf-8": "UTF8"}

    @staticmethod
    def simple_content(source, destinations, subject, text, html, message_id, now):
        """Returns the MIME message SES builds for a simple message, with a text and an HTML part when both exist."""
        message = EmailMessage()
        message["From"] = source
        message["To"] = ", ".join(destinations)
        message["Subject"] = subject
        message["Date"] = email.utils.format_datetime(now)
        message["Message-ID"] = f"<{message_id}@email.amazonses.com>"
        message["MIME-Version"] = "1.0"
        if text is not None:
            message.set_content(text, cte="quoted-printable")
            if html is not None:
                message.add_alternative(html, subtype="html", cte="quoted-printable")
        else:
            message.set_content(html or "", subtype="html", cte="quoted-printable")
        return message.as_string()

    @staticmethod
    def notification(message_id, source, destinations, content, recipients, action, now):
        """Returns the Received notification of SES for one SNS action of a rule."""
        parsed = email.message_from_string(content)
        decoded = email.message_from_string(content, policy=email.policy.default)
        timestamp = now.isoformat(timespec="milliseconds").replace("+00:00", "Z")
        encoding = SesReceivedNotifications.ENCODINGS.get(str(action.get("Encoding", "UTF-8")).lower(), "UTF8")
        body = base64.b64encode(content.encode("utf-8")).decode("ascii") if encoding == "BASE64" else content
        common = {
            "returnPath": source,
            "from": [str(decoded["From"] or source)],
            "date": parsed["Date"] or email.utils.format_datetime(now),
            "to": [str(address) for address in (decoded.get_all("To") or [])] or destinations,
            "messageId": parsed["Message-ID"] or message_id,
            "subject": str(decoded["Subject"] or ""),
        }
        passed = {"status": "PASS"}
        return {
            "notificationType": "Received",
            "mail": {
                "timestamp": timestamp,
                "source": source,
                "messageId": message_id,
                "destination": destinations,
                "headersTruncated": False,
                "headers": [{"name": name, "value": value} for name, value in parsed.items()],
                "commonHeaders": common,
            },
            "receipt": {
                "timestamp": timestamp,
                "processingTimeMillis": 0,
                "recipients": recipients,
                "spamVerdict": passed,
                "virusVerdict": passed,
                "spfVerdict": passed,
                "dkimVerdict": passed,
                "dmarcVerdict": passed,
                "action": {"type": "SNS", "topicArn": action["TopicArn"], "encoding": encoding},
            },
            "content": body,
        }


class SesReceiving:
    """Delivers each message the Moto SES backend sends to the SNS actions of the rules that receive it."""

    SUBJECT = "Amazon SES Email Receipt Notification"
    SIMPLE = threading.local()

    def __init__(self, client_factory, endpoint):
        """Takes the boto3 client factory and the AWS endpoint of the emulator, where SNS is served."""
        self.client_factory = client_factory
        self.endpoint = endpoint

    def publisher(self, topic_arn):
        """Returns an SNS client of the account and region of a topic, at the AWS endpoint of the emulator."""
        _, _, _, region, account_id, _ = topic_arn.split(":", 5)
        return self.client_factory(
            "sns",
            endpoint_url=self.endpoint,
            region_name=region,
            aws_access_key_id=account_id,
            aws_secret_access_key="test",
        )

    def deliver(self, backend, message_id, source, destinations, content):
        """Publishes the Received notification of each SNS action of each rule that receives the message."""
        addresses = [email.utils.parseaddr(address)[1] for address in destinations]
        now = datetime.datetime.now(datetime.timezone.utc)
        for rule, recipients in SesReceivingRules.matching(backend.receipt_rule_set, addresses):
            for action in rule.get("Actions") or []:
                sns = action.get("SNSAction")
                if not sns or not sns.get("TopicArn"):
                    continue
                notification = SesReceivedNotifications.notification(
                    message_id, source, addresses, content, recipients, sns, now
                )
                try:
                    self.publisher(sns["TopicArn"]).publish(
                        TopicArn=sns["TopicArn"], Subject=SesReceiving.SUBJECT, Message=json.dumps(notification)
                    )
                except Exception:
                    LOG.exception("ses receiving: could not publish to %s", sns["TopicArn"])

    @staticmethod
    def install():
        """Wraps the send operations of the Moto SES backend and keeps the parts of a simple SES v2 message."""
        import boto3
        from moto.ses.models import SESBackend
        from moto.sesv2.responses import SESV2Response

        receiving = SesReceiving(boto3.client, environ.get("EMULATOR_AWS_ENDPOINT", "http://localstack:4566"))
        simple = SesReceiving.SIMPLE

        send_email = SESBackend.send_email
        send_raw_email = SESBackend.send_raw_email
        respond = SESV2Response.send_email

        @functools.wraps(send_email)
        def send_and_receive(backend, source, subject, body, destinations):
            message = send_email(backend, source, subject, body, destinations)
            addresses = [address for group in destinations.values() for address in group]
            parts = getattr(simple, "parts", None) or {"Html": body}
            content = SesReceivedNotifications.simple_content(
                source,
                destinations.get("ToAddresses") or addresses,
                subject,
                parts.get("Text"),
                parts.get("Html"),
                message.id,
                datetime.datetime.now(datetime.timezone.utc),
            )
            receiving.deliver(backend, message.id, source, addresses, content)
            return message

        @functools.wraps(send_raw_email)
        def send_raw_and_receive(backend, source, destinations, raw_data):
            message = send_raw_email(backend, source, destinations, raw_data)
            receiving.deliver(backend, message.id, message.source, list(message.destinations), raw_data)
            return message

        @functools.wraps(respond)
        def respond_keeping_parts(response):
            content = json.loads(response.body or "{}").get("Content") or {}
            body = (content.get("Simple") or {}).get("Body") or {}
            simple.parts = {kind: part.get("Data") for kind, part in body.items() if isinstance(part, dict)}
            try:
                return respond(response)
            finally:
                simple.parts = None

        SESBackend.send_email = send_and_receive
        SESBackend.send_raw_email = send_raw_and_receive
        SESV2Response.send_email = respond_keeping_parts

