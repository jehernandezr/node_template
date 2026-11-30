# Emulator only: what the simulated deploy adds to the environment of every Lambda function of the service.

variable "emulator_lambda_environment" {
  description = "Variables that point a Lambda function at the emulator network, merged last."
  type        = map(string)
  default     = {}
}
