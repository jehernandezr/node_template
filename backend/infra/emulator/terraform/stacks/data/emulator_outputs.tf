# Emulator only: the database bootstrap input of the rds-postgres module, for the simulated deploy.

output "emulator_db_bootstrap" {
  description = "Input of the database bootstrap handler: users, group roles, databases and extensions."
  value       = module.rds.emulator_bootstrap_input
}
