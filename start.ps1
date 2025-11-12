# Maalipay Gateway Startup Script for Windows
# Run this script to start the application

Write-Host "Maalipay Payment Gateway - Starting..." -ForegroundColor Green

# Check if Node.js is installed
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "Error: Node.js is not installed or not in PATH" -ForegroundColor Red
    Write-Host "Please install Node.js from https://nodejs.org/" -ForegroundColor Yellow
    exit 1
}

# Check if PostgreSQL is running (optional check)
Write-Host "Note: Make sure PostgreSQL is running on localhost:5432" -ForegroundColor Yellow
Write-Host "Or update .env file with your database connection details" -ForegroundColor Yellow

# Load environment variables
if (Test-Path .env) {
    Write-Host "Loading .env file..." -ForegroundColor Green
    Get-Content .env | ForEach-Object {
        if ($_ -match '^\s*([^#][^=]+)\s*=\s*(.+)\s*$') {
            $name = $matches[1].Trim()
            $value = $matches[2].Trim()
            [Environment]::SetEnvironmentVariable($name, $value, "Process")
        }
    }
} else {
    Write-Host "Warning: .env file not found. Using defaults." -ForegroundColor Yellow
    Write-Host "Creating .env file with defaults..." -ForegroundColor Yellow
    # You can create .env manually or we'll use Docker
}

Write-Host "`nInstalling dependencies..." -ForegroundColor Green
npm install

if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: npm install failed" -ForegroundColor Red
    exit 1
}

Write-Host "`nRunning database migrations..." -ForegroundColor Green
npm run migrate

if ($LASTEXITCODE -ne 0) {
    Write-Host "Warning: Database migration may have failed. Continuing anyway..." -ForegroundColor Yellow
}

Write-Host "`nStarting server..." -ForegroundColor Green
Write-Host "API will be available at http://localhost:3000" -ForegroundColor Cyan
Write-Host "Health check: http://localhost:3000/health" -ForegroundColor Cyan
Write-Host "`nPress Ctrl+C to stop the server" -ForegroundColor Yellow

npm start


