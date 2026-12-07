"""Adds DeleteReceiptRule to the SES v1 of the Moto server.

Moto 5.2 creates, reads and updates SES receipt rules but cannot delete one: DeleteReceiptRule answers 500, so the
Terraform AWS provider retries the destroy of `aws_ses_receipt_rule` until it times out. The rule is removed from its
rule set, as SES does, and a rule set or a rule that is not there raises the error SES answers.
"""


class SesReceiptRuleDeletes:
    """Adds DeleteReceiptRule to the Moto SES backend and its response."""

    @staticmethod
    def install():
        """Adds the operation to the backend and to the response of SES v1."""
        from moto.core.responses import EmptyResult
        from moto.ses.exceptions import RuleSetDoesNotExist
        from moto.ses.models import SESBackend
        from moto.ses.responses import EmailResponse

        def delete_receipt_rule(backend, rule_set_name, rule_name):
            rule_set = backend.receipt_rule_set.get(rule_set_name)
            if rule_set is None:
                raise RuleSetDoesNotExist(f"Rule set does not exist: {rule_set_name}")
            rule_set.rules = [rule for rule in rule_set.rules if rule["Name"] != rule_name]

        def respond(response):
            response.backend.delete_receipt_rule(response._get_param("RuleSetName"), response._get_param("RuleName"))
            return EmptyResult()

        SESBackend.delete_receipt_rule = delete_receipt_rule
        EmailResponse.delete_receipt_rule = respond
