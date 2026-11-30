# Emulator only: the Application Auto Scaling resource id of the service, which the removed scaling target would hold.

locals {
  emulator_autoscaling_resource_id = "service/${var.cluster_name}/${aws_ecs_service.this.name}"
}
