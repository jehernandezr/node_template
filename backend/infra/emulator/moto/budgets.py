"""Adds the subscribers of a budget notification and the tags of a budget to the Moto server.

Moto 5.2 keeps the subscribers a budget notification is created with but has none of the subscriber operations, and
no tag operations for budgets. The Terraform AWS provider describes the subscribers and lists the tags after every
create of a budget, so `aws_budgets_budget` could not be created. The subscribers of a notification are listed,
created, updated and deleted as AWS Budgets does, finding the notification by its type, comparison, threshold and
threshold type, and the tags a budget is created or tagged with are kept by its ARN and listed.
"""

import json


class BudgetTags:
    """Keeps the tags of the budgets Moto stores, by ARN, and answers the three tag operations."""

    STORE = "_resource_tags"

    @staticmethod
    def tags(backend):
        """Returns the tags of the backend, by ARN, created empty the first time."""
        if not hasattr(backend, BudgetTags.STORE):
            setattr(backend, BudgetTags.STORE, {})
        return getattr(backend, BudgetTags.STORE)

    @staticmethod
    def merge(stored, tags):
        """Adds tags to a stored list, replacing the value of a key it already has."""
        keys = {tag["Key"] for tag in tags}
        return [tag for tag in stored if tag["Key"] not in keys] + list(tags)

    @staticmethod
    def install():
        """Wraps CreateBudget and adds TagResource, UntagResource and ListTagsForResource to the Moto response."""
        from moto.budgets.responses import BudgetsResponse

        ops = BudgetTags
        original_create = BudgetsResponse.create_budget

        def create_budget(response):
            answer = original_create(response)
            tags = response._get_param("ResourceTags")
            if tags:
                account_id = response._get_param("AccountId")
                name = response._get_param("Budget")["BudgetName"]
                arn = f"arn:aws:budgets::{account_id}:budget/{name}"
                store = ops.tags(response.backend)
                store[arn] = ops.merge(store.get(arn, []), tags)
            return answer

        def tag_resource(response):
            arn = response._get_param("ResourceARN")
            store = ops.tags(response.backend)
            store[arn] = ops.merge(store.get(arn, []), response._get_param("ResourceTags") or [])
            return json.dumps({})

        def untag_resource(response):
            arn = response._get_param("ResourceARN")
            removed = set(response._get_param("ResourceTagKeys") or [])
            store = ops.tags(response.backend)
            store[arn] = [tag for tag in store.get(arn, []) if tag["Key"] not in removed]
            return json.dumps({})

        def list_tags_for_resource(response):
            return json.dumps({"ResourceTags": ops.tags(response.backend).get(response._get_param("ResourceARN"), [])})

        BudgetsResponse.create_budget = create_budget
        BudgetsResponse.tag_resource = tag_resource
        BudgetsResponse.untag_resource = untag_resource
        BudgetsResponse.list_tags_for_resource = list_tags_for_resource


class BudgetSubscribers:
    """Answers the subscriber operations of the budget notifications Moto stores."""

    KEYS = ("NotificationType", "ComparisonOperator", "ThresholdType")

    @staticmethod
    def same(stored, wanted):
        """Returns whether two notification details name the same notification."""
        return all(stored.get(key) == wanted.get(key) for key in BudgetSubscribers.KEYS) and float(
            stored.get("Threshold", 0)
        ) == float(wanted.get("Threshold", 0))

    @staticmethod
    def install():
        """Adds the four subscriber operations to the Moto budgets response."""
        from moto.budgets.exceptions import NotFoundException
        from moto.budgets.responses import BudgetsResponse

        ops = BudgetSubscribers

        def notification(response):
            account_id = response._get_param("AccountId")
            budget_name = response._get_param("BudgetName")
            budget = response.backend.budgets.get(account_id, {}).get(budget_name)
            if budget is None:
                raise NotFoundException(f"Unable to get budget: {budget_name} - the budget doesn't exist.")
            wanted = response._get_param("Notification")
            for stored in budget.notifications:
                if ops.same(stored.details, wanted):
                    return stored
            raise NotFoundException("Unable to find the notification of the budget.")

        def describe_subscribers_for_notification(response):
            return json.dumps({"Subscribers": list(notification(response).subscribers)})

        def create_subscriber(response):
            notification(response).subscribers.append(response._get_param("Subscriber"))
            return json.dumps({})

        def update_subscriber(response):
            stored = notification(response)
            old = response._get_param("OldSubscriber")
            stored.subscribers = [
                response._get_param("NewSubscriber") if subscriber == old else subscriber
                for subscriber in stored.subscribers
            ]
            return json.dumps({})

        def delete_subscriber(response):
            stored = notification(response)
            removed = response._get_param("Subscriber")
            stored.subscribers = [subscriber for subscriber in stored.subscribers if subscriber != removed]
            return json.dumps({})

        for operation in (
            describe_subscribers_for_notification,
            create_subscriber,
            update_subscriber,
            delete_subscriber,
        ):
            setattr(BudgetsResponse, operation.__name__, operation)
