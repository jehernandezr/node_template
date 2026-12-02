# Emulator only: the provider skips reading the account id from STS on the emulator, so the budget gets the account
# of the emulated environment from emulator_data.tf, as the provider would read it in AWS.

resource "aws_budgets_budget" "this" {
  account_id = data.aws_caller_identity.emulator.account_id
}
