<#
.SYNOPSIS
    Validates, builds, and deploys the StockFlow AWS SAM production stack.
#>
param(
    [string]$StackName = "stockflow-prod",
    [string]$Region = "ap-south-1",
    [string]$JwtSecret = "",
    [string]$SesFromEmail = "noreply@stockflow.example.com",
    [string]$GitHubRepoUrl = "",
    [string]$GitHubAccessToken = ""
)

$ErrorActionPreference = "Stop"

Write-Host "1. Installing production backend dependencies..." -ForegroundColor Cyan
Push-Location "$PSScriptRoot\..\backend"
npm ci --omit=dev
Pop-Location

Write-Host "2. Validating SAM template..." -ForegroundColor Cyan
sam validate --template-file "$PSScriptRoot\sam_template_prod.json" --region $Region

Write-Host "3. Building SAM package..." -ForegroundColor Cyan
sam build --template-file "$PSScriptRoot\sam_template_prod.json" --use-container:$false

Write-Host "4. Deploying stack $StackName..." -ForegroundColor Cyan
$overrides = "EnvironmentName=prod SesFromEmail=$SesFromEmail"
if ($JwtSecret -ne "") { $overrides += " JwtSecret=$JwtSecret" }
if ($GitHubRepoUrl -ne "") { $overrides += " GitHubRepoUrl=$GitHubRepoUrl GitHubAccessToken=$GitHubAccessToken" }

sam deploy `
  --stack-name $StackName `
  --region $Region `
  --capabilities CAPABILITY_IAM `
  --resolve-s3 `
  --parameter-overrides $overrides

Write-Host "5. Stack outputs:" -ForegroundColor Green
aws cloudformation describe-stacks --stack-name $StackName --region $Region --query "Stacks[0].Outputs" --output table
