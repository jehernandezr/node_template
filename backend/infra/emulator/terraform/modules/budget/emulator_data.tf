# Emulator only: the account of the emulated environment, from the STS of LocalStack.

data "aws_caller_identity" "emulator" {}
