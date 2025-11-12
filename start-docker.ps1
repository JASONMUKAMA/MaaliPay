# Maalipay Gateway Docker Startup Script for Windows
# This will start everything in Docker containers

Write-Host "Maalipay Payment Gateway - Starting with Docker..." -ForegroundColor Green

# Check if Docker is installed
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host "Error: Docker is not installed or not in PATH" -ForegroundColor Red
    Write-Host "Please install Docker Desktop from https://www.docker.com/products/docker-desktop/" -ForegroundColor Yellow
    exit 1
}

# Check if Docker Compose is available
if (-not (Get-Command docker-compose -ErrorAction SilentlyContinue)) {
    Write-Host "Trying docker compose (without hyphen)..." -ForegroundColor Yellow
    if (-not (Get-Command docker -ErrorAction SilentlyContinue) -or (-not (docker compose version 2>$null))) {
        Write-Host "Error: Docker Compose is not available" -ForegroundColor Red
        exit 1
    }
    $dockerComposeCmd = "docker compose"
} else {
    $dockerComposeCmd = "docker-compose"
}

Write-Host "`nBuilding and starting containers..." -ForegroundColor Green
Write-Host "This will start: PostgreSQL, Redis, and the API server" -ForegroundColor Cyan

# Start services
Invoke-Expression "$dockerComposeCmd up --build"

Write-Host "`nServices started! API available at http://localhost:3000" -ForegroundColor Green

