# Emulator only: the input the bootstrap invocation would send, which the simulated deploy hands to the bootstrap
# handler against the emulator PostgreSQL, since the invocation itself is removed (emulator_override.tf).

output "emulator_bootstrap_input" {
  description = "Users with their secret ARNs, group roles, databases and extensions of the bootstrap invocation."
  value       = merge(local.bootstrap_spec, { extensions = local.bootstrap_extensions })
}
