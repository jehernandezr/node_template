variable "name_prefix" {
  description = "Prefix for the role and boundary names, for example node-template-dev."
  type        = string
}

variable "github_repository" {
  description = "GitHub repository that can assume the roles, in the form owner/name."
  type        = string

  validation {
    condition     = can(regex("^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", var.github_repository))
    error_message = "github_repository must have the form owner/name, without wildcards."
  }
}

variable "github_environment" {
  description = "GitHub environment whose jobs assume the deploy, publish and web roles; the plan role trusts <github_environment>-plan."
  type        = string

  validation {
    condition     = can(regex("^[A-Za-z0-9_.-]+$", var.github_environment))
    error_message = "github_environment does not allow wildcards or spaces."
  }
}

variable "create_provider" {
  description = "Creates the GitHub OIDC provider. There can only be one per account: in the second region or environment of the same account, set false and pass existing_provider_arn."
  type        = bool
  default     = true
}

variable "existing_provider_arn" {
  description = "ARN of the GitHub OIDC provider that already exists in the account. Required with create_provider = false."
  type        = string
  default     = null

  validation {
    condition     = var.create_provider || var.existing_provider_arn != null
    error_message = "With create_provider = false, existing_provider_arn must be set."
  }
}

variable "state_bucket" {
  description = "Bucket for the environment's Terraform state. The deploy role reads and writes it."
  type        = string
}

variable "deploy_policy_arns" {
  description = "Extra managed policies added to the deploy role, besides the deploy policy the module creates. Empty by default."
  type        = list(string)
  default     = []
}

variable "promotion_source_prefix" {
  description = "name_prefix of the environment whose images and Lambda packages a promotion copies (dev for staging and prod). Null reads the environment's own."
  type        = string
  default     = null
}

variable "artifacts_bucket_arn" {
  description = "ARN of the artifacts bucket (Lambda packages and mobile builds): the deploy and publish roles write it."
  type        = string
}

variable "artifacts_kms_key_arn" {
  description = "ARN of the CMK that encrypts the artifacts bucket."
  type        = string
}

variable "ecr_repository_arns" {
  description = "ARNs of the ECR repositories the deploy role pushes to. The role cannot create repositories."
  type        = list(string)
}

variable "tags" {
  description = "Tags for the module resources."
  type        = map(string)
  default     = {}
}

variable "workflows" {
  description = "Workflow file of each role under .github/workflows: deploy (deploy and plan roles), pr_plan, publish and web. The trust names it through the job_workflow_ref of the subject claim."
  type = object({
    deploy  = string
    pr_plan = string
    publish = string
    web     = string
  })
  default = {
    deploy  = "deploy.yml"
    pr_plan = "plan-pr.yml"
    publish = "mobile-release.yml"
    web     = "publish-web.yml"
  }

  validation {
    condition     = alltrue([for file in values(var.workflows) : can(regex("^[A-Za-z0-9_.-]+[.]ya?ml$", file))])
    error_message = "Each workflow is a file name under .github/workflows, without wildcards."
  }
}

variable "mobile_release_tags" {
  description = "Tag pattern whose mobile-release.yml the publish role trusts, besides main_branch."
  type        = string
  default     = "refs/tags/mobile-v*"

  validation {
    condition     = can(regex("^refs/tags/[A-Za-z0-9_.-]+[*]?$", var.mobile_release_tags))
    error_message = "mobile_release_tags is one refs/tags/ prefix, with at most a trailing wildcard."
  }
}

variable "main_branch" {
  description = "Branch whose workflows the deploy, plan, publish and web roles trust."
  type        = string
  default     = "main"
}

variable "create_pr_plan_role" {
  description = "Creates the read-only role that pull requests plan with. Only dev sets it."
  type        = bool
  default     = false
}

variable "pr_plan_denied_state_keys" {
  description = "State object keys the pull request plan role may not read, because they hold the X-Origin-Verify value: the edge state and the service state of each service with real time."
  type        = list(string)
  default     = []
}
