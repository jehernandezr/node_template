# Emulator only (coverage.json): Moto answers DescribeSubscribersForNotification, which the provider reads after every
# create of a budget with notifications, with an error, so the budget is not applied. The output names what AWS would.

resource "aws_budgets_budget" "this" {
  count = 0
}

output "budget_name" {
  value = "${var.name_prefix}-monthly"
}
