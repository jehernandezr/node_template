output "provider_arn" {
  description = "ARN of the GitHub OIDC provider used by the roles."
  value       = local.provider_arn
}

output "deploy_role_arn" {
  description = "Role of the deploy.yml build and deploy jobs: pushes the artifacts, plans and applies the stacks."
  value       = aws_iam_role.deploy.arn
}

output "plan_role_arn" {
  description = "Read-only role of the deploy.yml preview job, in the <environment>-plan GitHub environment."
  value       = aws_iam_role.plan["plan"].arn
}

output "pr_plan_role_arn" {
  description = "Read-only role of plan-pr.yml, or null where create_pr_plan_role is false."
  value       = try(aws_iam_role.plan["pr_plan"].arn, null)
}

output "publish_role_arn" {
  description = "Role that uploads the mobile builds to the artifacts bucket."
  value       = aws_iam_role.publish.arn
}

output "web_role_arn" {
  description = "Role that publishes the web app to its bucket and invalidates CloudFront."
  value       = aws_iam_role.web.arn
}

output "boundary_arn" {
  description = "Permission boundary of every pipeline role."
  value       = local.boundary_arn
}

output "deploy_policy" {
  description = "JSON of the deploy policy <name_prefix>-github-deploy that the deploy role carries."
  value       = local.deploy_stacks_policy
}

output "boundary_policy" {
  description = "JSON of the permission boundary of the pipeline roles and of every role they create."
  value       = local.boundary_policy
}

output "trust_subjects" {
  description = "Subject claims each role trusts, by role: deploy, plan, pr_plan, publish and web."
  value       = local.subjects
}
