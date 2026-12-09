"""Evaluates a resource-based IAM policy as IAM does for a request: an explicit deny wins, then an allow."""

import fnmatch
import json


class AuthPolicies:
    """Evaluates the statements of a policy for a principal, an action, a resource and the condition keys."""

    OPERATORS = {
        "StringEquals": lambda actual, expected: actual == expected,
        "StringNotEquals": lambda actual, expected: actual != expected,
        "StringEqualsIgnoreCase": lambda actual, expected: actual.lower() == expected.lower(),
        "StringLike": lambda actual, expected: AuthPolicies.like(actual, expected),
        "StringNotLike": lambda actual, expected: not AuthPolicies.like(actual, expected),
        "ArnEquals": lambda actual, expected: actual == expected,
        "ArnNotEquals": lambda actual, expected: actual != expected,
        "ArnLike": lambda actual, expected: AuthPolicies.like(actual, expected),
        "ArnNotLike": lambda actual, expected: not AuthPolicies.like(actual, expected),
    }
    NEGATED = {"StringNotEquals", "StringNotLike", "ArnNotEquals", "ArnNotLike"}

    @staticmethod
    def like(actual, pattern):
        """Tells whether a value matches a pattern with the * and ? wildcards of IAM, case-sensitively."""
        return fnmatch.fnmatchcase(actual, pattern.replace("[", "[[]"))

    @staticmethod
    def listed(value):
        """Returns a policy value as a list."""
        return value if isinstance(value, list) else [value]

    @staticmethod
    def principal_matches(principal, caller):
        """Tells whether the Principal of a statement names the caller: *, its role, its session or its account."""
        if principal == "*":
            return True
        names = AuthPolicies.listed(principal.get("AWS", [])) if isinstance(principal, dict) else []
        account = caller.get("aws:PrincipalAccount")
        return any(
            name == "*"
            or name in (caller.get("aws:PrincipalArn"), caller.get("principal"), account)
            or name == f"arn:aws:iam::{account}:root"
            for name in names
        )

    @staticmethod
    def condition_holds(condition, keys):
        """Tells whether every operator of a Condition block holds for the condition keys."""
        for operator, tests in (condition or {}).items():
            base = operator.removesuffix("IfExists")
            check = AuthPolicies.OPERATORS.get(base)
            if check is None:
                return False
            for key, expected in tests.items():
                actual = keys.get(key)
                if actual is None:
                    if operator.endswith("IfExists"):
                        continue
                    return False
                values = AuthPolicies.listed(expected)
                if base in AuthPolicies.NEGATED:
                    if not all(check(actual, value) for value in values):
                        return False
                elif not any(check(actual, value) for value in values):
                    return False
        return True

    @staticmethod
    def applies(statement, caller, action, resource):
        """Tells whether a statement covers the caller, the action, the resource and its condition."""
        if "Principal" in statement and not AuthPolicies.principal_matches(statement["Principal"], caller):
            return False
        if not any(AuthPolicies.like(action, item) for item in AuthPolicies.listed(statement.get("Action", []))):
            return False
        if not any(AuthPolicies.like(resource, item) for item in AuthPolicies.listed(statement.get("Resource", "*"))):
            return False
        return AuthPolicies.condition_holds(statement.get("Condition"), caller)

    @staticmethod
    def allows(document, caller, action, resource):
        """Tells whether a policy document allows a caller an action on a resource: no deny and at least one allow."""
        policy = json.loads(document) if isinstance(document, str) else document
        statements = AuthPolicies.listed(policy.get("Statement", []))
        matching = [item for item in statements if AuthPolicies.applies(item, caller, action, resource)]
        if any(item.get("Effect") == "Deny" for item in matching):
            return False
        return any(item.get("Effect") == "Allow" for item in matching)
