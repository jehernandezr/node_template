"""Completes the SES v2 of the Moto server where the Terraform stacks read and write it.

LocalStack Community does not emulate SES v2, so Moto answers it, with these gaps:

- Moto 5.2 keeps the whole SendingOptions of a configuration set where SES v1 keeps a boolean and wraps it again on
  the way out, so GetConfigurationSet answers `{"SendingEnabled": {"SendingEnabled": true}}`, which the Terraform AWS
  provider cannot read. SendingEnabled is read from what was stored, and is true when nothing was given, as in SES.
  It also answers an empty object for every option that was not given, which the provider reads as a block to remove;
  SES leaves them out.
- It tags an email identity under `email-identity/<name>`, while the ARN of an identity, which the provider lists the
  tags of, is `identity/<name>`. The tags are kept under that ARN too.
- It writes LastKeyGenerationTimestamp of a DKIM identity as ISO text, where the API answers epoch seconds, and gives
  an Easy DKIM identity no tokens, where SES gives three that name its CNAME records. The tokens are derived from the
  identity, so they are stable across reads.
- It has no configuration set event destinations and no MAIL FROM attributes. They are stored and read back, updated
  and deleted as SES v2 does, on server routes this module adds, since the catch-all route of Moto for SES v2 does not
  reach the server.
"""

import hashlib
import json
from datetime import datetime
from urllib.parse import unquote


class SesV2ConfigurationSets:
    """Rewrites the view that the Moto configuration set reports to SES v2: SendingEnabled as a boolean, no empty option."""

    OPTIONS = ("TrackingOptions", "DeliveryOptions", "ReputationOptions", "SuppressionOptions", "VdmOptions")

    @staticmethod
    def sending_enabled(stored):
        """Returns whether sending is enabled, from the SES v1 boolean or the SES v2 SendingOptions Moto stored."""
        if isinstance(stored, dict):
            return bool(stored.get("SendingEnabled", True))
        return bool(stored)

    @staticmethod
    def install():
        """Wraps the SES v2 view of the Moto configuration set."""
        from moto.ses.models import ConfigurationSet

        original = ConfigurationSet.to_dict_v2

        def to_dict_v2(configuration_set):
            view = original(configuration_set)
            view["SendingOptions"] = {
                "SendingEnabled": SesV2ConfigurationSets.sending_enabled(configuration_set.enabled)
            }
            for option in SesV2ConfigurationSets.OPTIONS:
                if not view.get(option):
                    view.pop(option, None)
            return view

        ConfigurationSet.to_dict_v2 = to_dict_v2


class SesV2IdentityTags:
    """Keeps the tags of a Moto email identity under the ARN SES gives an identity, `identity/<name>`."""

    @staticmethod
    def install():
        """Wraps the SES v2 create of an email identity so its tags are also kept under the identity ARN."""
        from moto.sesv2.models import SESV2Backend, get_arn

        original = SESV2Backend.create_email_identity

        def create_email_identity(backend, email_identity, tags, *args, **kwargs):
            created = original(backend, email_identity, tags, *args, **kwargs)
            if tags:
                backend.core_backend.tagger.tag_resource(
                    arn=get_arn(backend, "ses", f"identity/{email_identity}"), tags=tags
                )
            return created

        SESV2Backend.create_email_identity = create_email_identity


class SesV2Dkim:
    """Gives a Moto Easy DKIM identity its three tokens and its key generation time in epoch seconds."""

    FIELD = "LastKeyGenerationTimestamp"
    TOKENS = 3
    EASY_DKIM = "AWS_SES"

    @staticmethod
    def tokens(identity):
        """Returns the three DKIM tokens of an identity, 32 lowercase characters each, as SES gives them."""
        return [
            hashlib.sha256(f"{identity}:{index}".encode("utf-8")).hexdigest()[:32] for index in range(SesV2Dkim.TOKENS)
        ]

    @staticmethod
    def epoch(value):
        """Returns an ISO timestamp as epoch seconds, and any other value unchanged."""
        if isinstance(value, str):
            return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
        return value

    @staticmethod
    def install():
        """Wraps the constructor of the Moto email identity so its DKIM attributes read as SES v2 answers them."""
        from moto.ses.models import EmailIdentity

        original = EmailIdentity.__init__

        def construct(identity, *args, **kwargs):
            original(identity, *args, **kwargs)
            attributes = identity.dkim_attributes
            if SesV2Dkim.FIELD in attributes:
                attributes[SesV2Dkim.FIELD] = SesV2Dkim.epoch(attributes[SesV2Dkim.FIELD])
            if attributes.get("SigningAttributesOrigin") == SesV2Dkim.EASY_DKIM and identity.identity_type == "DOMAIN":
                attributes["Tokens"] = SesV2Dkim.tokens(identity.email_identity)

        EmailIdentity.__init__ = construct


class SesV2Routes:
    """Adds the server routes of the operations this module adds to the SES v2 of Moto."""

    PATHS = (
        "{0}/v2/email/configuration-sets/(?P<ConfigurationSetName>[^/]+)/event-destinations$",
        "{0}/v2/email/configuration-sets/(?P<ConfigurationSetName>[^/]+)/event-destinations/(?P<EventDestinationName>[^/]+)$",
        "{0}/v2/email/identities/(?P<EmailIdentity>[^/]+)/mail-from$",
    )

    @staticmethod
    def install():
        """Adds each path to the routes Moto builds its SES v2 server from."""
        from moto.sesv2 import urls
        from moto.sesv2.responses import SESV2Response

        for path in SesV2Routes.PATHS:
            urls.url_paths[path] = SESV2Response.dispatch


class SesV2MailFrom:
    """Stores the MAIL FROM attributes of a Moto email identity and reports them in GetEmailIdentity."""

    STORE = "_mail_from"
    VERIFIED = "SUCCESS"

    @staticmethod
    def install():
        """Adds PutEmailIdentityMailFromAttributes and reads the stored attributes back with the identity."""
        from moto.ses.models import EmailIdentity
        from moto.sesv2.responses import SESV2Response

        original = EmailIdentity.get_response_object

        def get_response_object(identity):
            view = original.fget(identity)
            stored = getattr(identity, SesV2MailFrom.STORE, None)
            if stored is not None:
                view["MailFromAttributes"] = stored
            return view

        def put_email_identity_mail_from_attributes(response):
            name = unquote(response.path.split("?")[0]).split("/")[-2]
            identity = response.sesv2_backend.get_email_identity(email_identity=name)
            setattr(
                identity,
                SesV2MailFrom.STORE,
                {
                    "MailFromDomain": response._get_param("MailFromDomain"),
                    "MailFromDomainStatus": SesV2MailFrom.VERIFIED,
                    "BehaviorOnMxFailure": response._get_param("BehaviorOnMxFailure") or "USE_DEFAULT_VALUE",
                },
            )
            return json.dumps({})

        EmailIdentity.get_response_object = property(get_response_object)
        SESV2Response.put_email_identity_mail_from_attributes = put_email_identity_mail_from_attributes


class SesV2EventDestinations:
    """Adds the configuration set event destination operations to the Moto SES v2 response."""

    STORE = "_event_destinations"
    SEGMENT = "configuration-sets"

    @staticmethod
    def place(response):
        """Returns the configuration set and the event destination a request names, the second one or None."""
        segments = [segment for segment in unquote(response.path.split("?")[0]).split("/") if segment]
        after = segments[segments.index(SesV2EventDestinations.SEGMENT) + 1 :]
        return after[0], after[2] if len(after) > 2 else None

    @staticmethod
    def destinations(response, configuration_set):
        """Returns the event destinations of a configuration set that exists, by name."""
        response.sesv2_backend.get_configuration_set(configuration_set_name=configuration_set)
        store = getattr(response.sesv2_backend, SesV2EventDestinations.STORE, None)
        if store is None:
            store = {}
            setattr(response.sesv2_backend, SesV2EventDestinations.STORE, store)
        return store.setdefault(configuration_set, {})

    @staticmethod
    def install():
        """Adds create, get, update and delete of event destinations to the SES v2 response of Moto."""
        from moto.sesv2.responses import SESV2Response

        ops = SesV2EventDestinations

        def create_configuration_set_event_destination(response):
            configuration_set, _ = ops.place(response)
            name = response._get_param("EventDestinationName")
            ops.destinations(response, configuration_set)[name] = response._get_param("EventDestination")
            return json.dumps({})

        def get_configuration_set_event_destinations(response):
            configuration_set, _ = ops.place(response)
            stored = ops.destinations(response, configuration_set)
            return json.dumps(
                {"EventDestinations": [{"Name": name, **destination} for name, destination in stored.items()]}
            )

        def update_configuration_set_event_destination(response):
            configuration_set, name = ops.place(response)
            ops.destinations(response, configuration_set)[name] = response._get_param("EventDestination")
            return json.dumps({})

        def delete_configuration_set_event_destination(response):
            configuration_set, name = ops.place(response)
            ops.destinations(response, configuration_set).pop(name, None)
            return json.dumps({})

        for operation in (
            create_configuration_set_event_destination,
            get_configuration_set_event_destinations,
            update_configuration_set_event_destination,
            delete_configuration_set_event_destination,
        ):
            setattr(SESV2Response, operation.__name__, operation)
